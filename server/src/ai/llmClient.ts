import { env } from "../config/env.js";

export type LlmProviderName = "gemini" | "groq";

export interface LlmResult {
  text: string;
  provider: LlmProviderName;
}

export interface LlmGenerateOptions {
  system?: string;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
  jsonMode?: boolean;
}

export interface ProviderTelemetry {
  configured: boolean;
  calls: number;
  successes: number;
  rateLimits: number;
  cooldownRemainingSec: number;
}

export interface LlmClient {
  isConfigured(): boolean;
  generate(prompt: string, options?: LlmGenerateOptions): Promise<LlmResult | null>;
  getTelemetry?(): Record<LlmProviderName, ProviderTelemetry>;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export class MultiProviderLlmClient implements LlmClient {
  private geminiKey: string;
  private geminiModel: string;
  private groqKey: string;
  private groqModel: string;
  private cooldownUntil: Record<LlmProviderName, number> = {
    gemini: 0,
    groq: 0,
  };
  private stats: Record<LlmProviderName, { calls: number; successes: number; rateLimits: number }> = {
    gemini: { calls: 0, successes: 0, rateLimits: 0 },
    groq: { calls: 0, successes: 0, rateLimits: 0 },
  };

  getTelemetry(): Record<LlmProviderName, ProviderTelemetry> {
    const now = Date.now();
    return {
      gemini: {
        configured: Boolean(this.geminiKey),
        ...this.stats.gemini,
        cooldownRemainingSec: Math.max(0, Math.ceil((this.cooldownUntil.gemini - now) / 1000)),
      },
      groq: {
        configured: Boolean(this.groqKey),
        ...this.stats.groq,
        cooldownRemainingSec: Math.max(0, Math.ceil((this.cooldownUntil.groq - now) / 1000)),
      },
    };
  }

  constructor(config?: {
    geminiApiKey?: string;
    geminiModel?: string;
    groqApiKey?: string;
    groqModel?: string;
  }) {
    this.geminiKey = (config?.geminiApiKey ?? env.geminiApiKey).trim();
    this.geminiModel = (config?.geminiModel ?? env.geminiModel).trim();
    this.groqKey = (config?.groqApiKey ?? env.groqApiKey).trim();
    this.groqModel = (config?.groqModel ?? env.groqModel).trim();
  }

  isConfigured(): boolean {
    return Boolean(this.geminiKey || this.groqKey);
  }

  async generate(
    prompt: string,
    options: LlmGenerateOptions = {}
  ): Promise<LlmResult | null> {
    const timeoutMs = options.timeoutMs ?? 5000;
    const now = Date.now();

    // 1. Primary: Gemini (skip briefly during 429 cooldown)
    if (this.geminiKey && now >= this.cooldownUntil.gemini) {
      const gemini = await this.callGemini(prompt, options, timeoutMs);
      if (gemini) return gemini;
    }

    // 2. Fallback: Groq (skip briefly during 429 cooldown)
    if (this.groqKey && now >= this.cooldownUntil.groq) {
      const groq = await this.callGroq(prompt, options, timeoutMs);
      if (groq) return groq;
    }

    return null;
  }

  private async callGemini(
    prompt: string,
    options: LlmGenerateOptions,
    timeoutMs: number
  ): Promise<LlmResult | null> {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        this.geminiModel
      )}:generateContent?key=${encodeURIComponent(this.geminiKey)}`;

      const body: Record<string, unknown> = {
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: options.temperature ?? 0.3,
          maxOutputTokens: options.maxTokens ?? 220,
          ...(options.jsonMode ? { responseMimeType: "application/json" } : {}),
        },
      };

      if (options.system) {
        body.systemInstruction = { parts: [{ text: options.system }] };
      }

      this.stats.gemini.calls += 1;
      const res = await fetchWithTimeout(
        url,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
        timeoutMs
      );

      if (!res.ok) {
        if (res.status === 429) {
          this.stats.gemini.rateLimits += 1;
          this.cooldownUntil.gemini = Date.now() + 60_000;
          console.warn("[ai:gemini] HTTP 429 — cooling down 60s, routing to Groq");
        } else {
          console.warn(`[ai:gemini] HTTP ${res.status} — falling back to Groq if configured`);
        }
        return null;
      }

      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (!text) return null;
      this.stats.gemini.successes += 1;
      return { text, provider: "gemini" };
    } catch (err) {
      console.warn(
        `[ai:gemini] Request failed:`,
        err instanceof Error ? err.message : err
      );
      return null;
    }
  }

  private async callGroq(
    prompt: string,
    options: LlmGenerateOptions,
    timeoutMs: number
  ): Promise<LlmResult | null> {
    try {
      const messages: Array<{ role: string; content: string }> = [];
      if (options.system) {
        messages.push({ role: "system", content: options.system });
      }
      messages.push({ role: "user", content: prompt });

      const isGptOss = this.groqModel.includes("gpt-oss");
      const body: Record<string, unknown> = {
        model: this.groqModel,
        messages,
        temperature: options.temperature ?? 0.3,
        max_tokens: isGptOss
          ? Math.max(200, options.maxTokens ?? 220)
          : (options.maxTokens ?? 220),
        ...(isGptOss ? { reasoning_effort: "low" } : {}),
        ...(options.jsonMode ? { response_format: { type: "json_object" } } : {}),
      };

      this.stats.groq.calls += 1;
      const res = await fetchWithTimeout(
        "https://api.groq.com/openai/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${this.groqKey}`,
          },
          body: JSON.stringify(body),
        },
        timeoutMs
      );

      if (!res.ok) {
        if (res.status === 429) {
          this.stats.groq.rateLimits += 1;
          this.cooldownUntil.groq = Date.now() + 60_000;
          console.warn("[ai:groq] HTTP 429 — cooling down 60s");
        } else {
          console.warn(`[ai:groq] HTTP ${res.status}`);
        }
        return null;
      }

      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const text = data.choices?.[0]?.message?.content?.trim();
      if (!text) return null;
      this.stats.groq.successes += 1;
      return { text, provider: "groq" };
    } catch (err) {
      console.warn(
        `[ai:groq] Request failed:`,
        err instanceof Error ? err.message : err
      );
      return null;
    }
  }
}
