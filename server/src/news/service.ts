import type { LlmClient } from "../ai/llmClient.js";

export interface NewsArticle {
  id: string;
  title: string;
  url: string;
  description: string;
  imageUrl: string | null;
  source: string;
  publishedAt: string;
  tag?: string;
}

export interface CricketVideo {
  id: string;
  videoId: string;
  title: string;
  url: string;
  thumbnailUrl: string;
  channel: string;
  publishedAt: string;
}

export interface NewsHubPayload {
  digest: string;
  featured: NewsArticle | null;
  trending: NewsArticle[];
  latest: NewsArticle[];
  videos: CricketVideo[];
  updatedAt: string;
  nextRefreshAt: string;
  aiSource: "gemini" | "groq" | "fallback";
}

const NEWS_FEEDS = [
  {
    source: "ESPNcricinfo",
    url: "https://www.espncricinfo.com/rss/content/story/feeds/0.xml",
    maxItems: 28,
  },
  {
    source: "BBC Sport",
    url: "https://feeds.bbci.co.uk/sport/cricket/rss.xml",
    maxItems: 20,
  },
  {
    source: "Google News",
    url: "https://news.google.com/rss/search?q=cricket+when:2d&hl=en-IN&gl=IN&ceid=IN:en",
    maxItems: 20,
  },
];

const VIDEO_FEEDS = [
  {
    channel: "cricket.com.au",
    url: "https://www.youtube.com/feeds/videos.xml?channel_id=UCkBY0aHJP9BwjZLDYxAQrKg",
    maxItems: 10,
  },
];

// Update once every 24 hours (daily edition)
export const DAILY_REFRESH_MS = 24 * 60 * 60 * 1000;
const MANUAL_REFRESH_COOLDOWN_MS = 5 * 60 * 1000;

function decodeEntities(raw: string): string {
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function upgradeHttps(url: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("http://")) {
    return `https://${trimmed.slice("http://".length)}`;
  }
  return trimmed.startsWith("https://") ? trimmed : null;
}

function extractTag(block: string, tagName: string): string {
  const re = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, "i");
  const match = block.match(re);
  return match ? decodeEntities(match[1]) : "";
}

function extractAttr(block: string, tagName: string, attrName: string): string {
  const re = new RegExp(`<${tagName}[^>]*\\s${attrName}=["']([^"']+)["'][^>]*\\/?>`, "i");
  const match = block.match(re);
  return match ? decodeEntities(match[1]) : "";
}

export function parseRssItems(xml: string, source: string, maxItems = 20): NewsArticle[] {
  const matches = xml.match(/<item\b[\s\S]*?<\/item>/gi) ?? [];
  const results: NewsArticle[] = [];

  for (const block of matches) {
    if (results.length >= maxItems) break;
    const title = extractTag(block, "title");
    const url = extractTag(block, "link");
    if (!title || !url || !/^https?:\/\//i.test(url)) continue;

    // Strip Google News trailing " - Source Name" suffix when source tag is present
    const pubSource = extractTag(block, "source") || source;
    const cleanTitle =
      source === "Google News" && pubSource !== source
        ? title.replace(new RegExp(`\\s*-\\s*${pubSource.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"), "").trim()
        : title;

    const description = extractTag(block, "description").slice(0, 240);
    const pubRaw = extractTag(block, "pubDate");
    const parsedDate = pubRaw ? new Date(pubRaw) : new Date();
    const publishedAt = Number.isNaN(parsedDate.getTime())
      ? new Date().toISOString()
      : parsedDate.toISOString();

    const coverImg = extractTag(block, "coverImages");
    const mediaContentUrl = extractAttr(block, "media:content", "url");
    const mediaThumbUrl = extractAttr(block, "media:thumbnail", "url");
    const enclosureUrl = extractAttr(block, "enclosure", "url");

    const imageUrl = upgradeHttps(
      coverImg || mediaContentUrl || mediaThumbUrl || enclosureUrl || null
    );

    results.push({
      id: `${source.toLowerCase().replace(/\s+/g, "-")}-${results.length}-${url.slice(-16)}`,
      title: cleanTitle || title,
      url,
      description,
      imageUrl,
      source: pubSource,
      publishedAt,
      tag: inferTag(cleanTitle || title),
    });
  }

  return results;
}

export function parseYouTubeAtom(
  xml: string,
  channelFallback: string,
  maxItems = 8
): CricketVideo[] {
  const entries = xml.match(/<entry\b[\s\S]*?<\/entry>/gi) ?? [];
  const results: CricketVideo[] = [];

  for (const block of entries) {
    if (results.length >= maxItems) break;
    const videoId = extractTag(block, "yt:videoId");
    const title = extractTag(block, "title");
    if (!videoId || !title) continue;

    const publishedRaw = extractTag(block, "published");
    const parsedDate = publishedRaw ? new Date(publishedRaw) : new Date();
    const publishedAt = Number.isNaN(parsedDate.getTime())
      ? new Date().toISOString()
      : parsedDate.toISOString();

    const authorName = extractTag(block, "name") || channelFallback;
    const link = extractAttr(block, "link", "href") || `https://www.youtube.com/watch?v=${videoId}`;

    results.push({
      id: `yt-${videoId}`,
      videoId,
      title,
      url: link,
      thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      channel: authorName,
      publishedAt,
    });
  }

  return results;
}

function inferTag(title: string): string {
  const t = title.toLowerCase();
  if (/\b(test|ashes|mcg|scg|lords|day \d)\b/.test(t)) return "TEST";
  if (/\b(t20i|t20|super over)\b/.test(t)) return "T20I";
  if (/\b(odi|one-day)\b/.test(t)) return "ODI";
  if (/\b(ipl|bbl|wbbl|psl|league|auction)\b/.test(t)) return "LEAGUE";
  if (/\b(injur|ruled out|squad|call-up|captain)\b/.test(t)) return "SQUAD";
  if (/\b(women|wpl|wbbl)\b/.test(t)) return "WOMEN";
  return "NEWS";
}

function deduplicateArticles(items: NewsArticle[]): NewsArticle[] {
  const seen = new Set<string>();
  const out: NewsArticle[] = [];
  for (const item of items) {
    const key = item.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

async function fetchText(url: string, timeoutMs = 6500): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 KrikbuzzLive/1.0 (+https://krikbuzz.live)",
        Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9",
      },
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export class CricketNewsService {
  private cache: NewsHubPayload | null = null;
  private lastFetchAt = 0;
  private refreshTimer: NodeJS.Timeout | null = null;
  private inFlight: Promise<NewsHubPayload> | null = null;

  constructor(private llm?: LlmClient) {}

  startAutoRefresh(intervalMs = DAILY_REFRESH_MS): void {
    this.stopAutoRefresh();
    // Warm daily edition asynchronously so server boot stays instant
    void this.getHub(false).catch(() => {});
    this.refreshTimer = setInterval(() => {
      void this.getHub(true).catch(() => {});
    }, intervalMs);
  }

  stopAutoRefresh(): void {
    if (this.refreshTimer) {
      clearInterval(this.refreshTimer);
      this.refreshTimer = null;
    }
  }

  async getHub(force = false): Promise<NewsHubPayload> {
    const age = Date.now() - this.lastFetchAt;
    if (this.cache && !force && age < DAILY_REFRESH_MS) {
      return this.cache;
    }
    if (this.cache && force && age < MANUAL_REFRESH_COOLDOWN_MS) {
      return this.cache;
    }
    if (this.inFlight) {
      return this.inFlight;
    }

    this.inFlight = this.refreshNow().finally(() => {
      this.inFlight = null;
    });
    return this.inFlight;
  }

  private async refreshNow(): Promise<NewsHubPayload> {
    const [newsBatches, videoBatches] = await Promise.all([
      Promise.all(
        NEWS_FEEDS.map(async (f) => {
          const xml = await fetchText(f.url);
          return xml ? parseRssItems(xml, f.source, f.maxItems) : [];
        })
      ),
      Promise.all(
        VIDEO_FEEDS.map(async (f) => {
          const xml = await fetchText(f.url);
          return xml ? parseYouTubeAtom(xml, f.channel, f.maxItems) : [];
        })
      ),
    ]);

    const articles = deduplicateArticles(newsBatches.flat()).sort(
      (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    );

    const videos = videoBatches
      .flat()
      .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
      .slice(0, 8);

    const { featuredIndex, digest, aiSource } = await this.curateWithAi(articles);

    const featured = articles[featuredIndex] ?? articles[0] ?? null;
    const remaining = articles.filter((a) => !featured || a.url !== featured.url);

    // Prefer illustrated stories for the secondary Trending Stories grid (6 stories)
    const trending = [
      ...remaining.filter((a) => Boolean(a.imageUrl)),
      ...remaining.filter((a) => !a.imageUrl),
    ].slice(0, 6);

    const usedUrls = new Set<string>([
      ...(featured ? [featured.url] : []),
      ...trending.map((t) => t.url),
    ]);

    // 16 distinct Latest News headlines (fall back to remaining if feeds returned fewer)
    const distinctLatest = remaining.filter((a) => !usedUrls.has(a.url));
    const latest = (distinctLatest.length >= 12 ? distinctLatest : remaining).slice(0, 16);

    const now = Date.now();
    const payload: NewsHubPayload = {
      digest,
      featured,
      trending,
      latest,
      videos,
      updatedAt: new Date(now).toISOString(),
      nextRefreshAt: new Date(now + DAILY_REFRESH_MS).toISOString(),
      aiSource,
    };

    if (articles.length > 0 || videos.length > 0 || !this.cache) {
      this.cache = payload;
      this.lastFetchAt = now;
    }
    return this.cache;
  }

  private async curateWithAi(articles: NewsArticle[]): Promise<{
    featuredIndex: number;
    digest: string;
    aiSource: "gemini" | "groq" | "fallback";
  }> {
    const withImageIdx = articles.findIndex((a) => Boolean(a.imageUrl));
    const fallbackIdx = withImageIdx >= 0 ? withImageIdx : 0;

    if (articles.length === 0) {
      return {
        featuredIndex: 0,
        digest: "Latest cricket stories will appear here as soon as the daily edition refreshes.",
        aiSource: "fallback",
      };
    }

    const fallbackDigest = `Today's top cricket stories: ${articles
      .slice(0, 3)
      .map((a) => a.title)
      .join(" · ")}.`;

    if (this.llm && this.llm.isConfigured()) {
      const topList = articles.slice(0, 14).map((a, i) => ({
        index: i,
        title: a.title,
        source: a.source,
        hasImage: Boolean(a.imageUrl),
      }));

      const res = await this.llm.generate(
        `Headlines:\n${JSON.stringify(topList)}\n\nRespond ONLY with JSON: {"featuredIndex": <number from list, prefer hasImage=true>, "digest": "<2-3 crisp sentences summarizing today's biggest cricket storylines strictly from these headlines>"}`,
        {
          system:
            "You are the Krikbuzz Live daily news editor. Summarize ONLY the real headlines provided. Never invent scores, names, or stories not in the list.",
          temperature: 0.2,
          maxTokens: 180,
          timeoutMs: 4500,
          jsonMode: true,
        }
      );

      if (res?.text) {
        try {
          const parsed = JSON.parse(res.text) as {
            featuredIndex?: number;
            digest?: string;
          };
          const idx =
            typeof parsed.featuredIndex === "number" &&
            parsed.featuredIndex >= 0 &&
            parsed.featuredIndex < articles.length
              ? articles[parsed.featuredIndex].imageUrl
                ? parsed.featuredIndex
                : fallbackIdx
              : fallbackIdx;
          const digest =
            typeof parsed.digest === "string" && parsed.digest.trim().length > 15
              ? parsed.digest.trim()
              : fallbackDigest;
          return { featuredIndex: idx, digest, aiSource: res.provider };
        } catch {
          // fall through to fallback
        }
      }
    }

    return {
      featuredIndex: fallbackIdx,
      digest: fallbackDigest,
      aiSource: "fallback",
    };
  }
}
