import type { LlmClient } from "../ai/llmClient.js";

export interface ModerationResult {
  allowed: boolean;
  reason?: string;
  source: "rule" | "ai" | "default";
}

// Fast local guard catches blatant abuse immediately even without network/AI
const BLOCKED_PATTERNS: Array<{ regex: RegExp; reason: string }> = [
  {
    regex: /\b(kill yourself|kys|i will kill you|murder you|die in hell)\b/i,
    reason: "Threats or violent harassment are not allowed.",
  },
  {
    regex: /\b(fuck(?:ing|er|ed)?|motherfucker|bitch|asshole|bastard|cunt|slut|whore|dickhead|retard(?:ed)?|chutiya|madarchod|bhenchod|harami)\b/i,
    reason: "Abusive language or slurs are not allowed in fan chat.",
  },
  {
    regex: /\b(nigger|faggot|kike|paki)\b/i,
    reason: "Hate speech or slurs are not allowed in fan chat.",
  },
];

function extractJsonObject(raw: string): { allowed?: boolean; reason?: string } | null {
  try {
    return JSON.parse(raw) as { allowed?: boolean; reason?: string };
  } catch {
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]) as { allowed?: boolean; reason?: string };
    } catch {
      return null;
    }
  }
}

export async function moderateChatMessage(
  text: string,
  llm?: LlmClient
): Promise<ModerationResult> {
  const cleaned = text.trim();

  // 1. Instant deterministic baseline
  for (const rule of BLOCKED_PATTERNS) {
    if (rule.regex.test(cleaned)) {
      return {
        allowed: false,
        reason: rule.reason,
        source: "rule",
      };
    }
  }

  // 2. AI moderation for nuanced toxicity, veiled threats, harassment, spam
  if (llm && llm.isConfigured()) {
    const res = await llm.generate(
      `Classify this live cricket fan chat message for moderation.\nMessage: ${JSON.stringify(
        cleaned
      )}\n\nRespond ONLY with JSON: {"allowed": true|false, "reason": "short reason if blocked"}`,
      {
        system:
          "You moderate a live sports fan chat. Allow enthusiastic cheering, friendly rivalry, banter about cricket shots/bowling, and normal opinions. Block hate speech, slurs, profanity, personal insults directed at users/players, sexual harassment, threats, scams, or spam.",
        temperature: 0,
        maxTokens: 100,
        timeoutMs: 3500,
        jsonMode: true,
      }
    );

    if (res?.text) {
      const parsed = extractJsonObject(res.text);
      if (parsed && typeof parsed.allowed === "boolean") {
        if (!parsed.allowed) {
          return {
            allowed: false,
            reason: parsed.reason?.trim() || "Flagged as abusive by AI moderation.",
            source: "ai",
          };
        }
        return { allowed: true, source: "ai" };
      }
    }
  }

  return { allowed: true, source: "default" };
}
