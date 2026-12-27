import { Router } from "express";
import { z } from "zod";
import type { LlmClient } from "../ai/llmClient.js";
import { type AuthenticatedRequest, requireAuth } from "../auth/middleware.js";
import { moderateChatMessage } from "../chat/moderation.js";
import { SlidingWindowRateLimiter } from "../chat/rateLimit.js";
import type { ChatMessageRecord, ChatStore } from "../chat/store.js";
import type { MatchStore } from "../cricket/matchStore.js";

const chatBodySchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, "Message cannot be empty")
    .max(400, "Message must be 400 characters or fewer"),
});

const ALLOWED_REACTIONS = ["🔥", "👏", "🏏", "🎉", "😱", "💔"] as const;

const reactionSchema = z.object({
  emoji: z.enum(ALLOWED_REACTIONS),
});

export function createChatRouter(options: {
  matchStore: MatchStore;
  chatStore: ChatStore;
  llm?: LlmClient;
  rateLimiter?: SlidingWindowRateLimiter;
  onMessageCreated?: (matchId: string, message: ChatMessageRecord) => void | Promise<void>;
  onReaction?: (matchId: string, emoji: string) => void | Promise<void>;
}): Router {
  const router = Router({ mergeParams: true });
  const limiter = options.rateLimiter ?? new SlidingWindowRateLimiter(5, 10_000);
  const reactionLimiter = new SlidingWindowRateLimiter(8, 5_000);

  router.post("/reactions", async (req, res, next) => {
    try {
      const matchId = String((req.params as Record<string, string>).id);
      const parsed = reactionSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Unsupported reaction emoji" });
        return;
      }

      const key = `${matchId}:${req.ip ?? "anon"}`;
      const rate = reactionLimiter.check(key);
      if (!rate.allowed) {
        res.status(429).json({ error: "Too many reactions — take a breath!" });
        return;
      }

      if (options.onReaction) {
        await options.onReaction(matchId, parsed.data.emoji);
      }
      res.status(201).json({ ok: true, emoji: parsed.data.emoji });
    } catch (err) {
      next(err);
    }
  });

  router.get("/chat", async (req, res, next) => {
    try {
      const matchId = String((req.params as Record<string, string>).id);
      const match = await options.matchStore.getMatchById(matchId);
      if (!match) {
        res.status(404).json({ error: "Match not found" });
        return;
      }

      const rawLimit = Number(req.query.limit ?? 60);
      const limit = Number.isFinite(rawLimit) ? rawLimit : 60;
      const messages = await options.chatStore.listRecent(match.id, limit);
      res.json({ messages });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    "/chat",
    requireAuth,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const matchId = String((req.params as Record<string, string>).id);
        const match = await options.matchStore.getMatchById(matchId);
        if (!match) {
          res.status(404).json({ error: "Match not found" });
          return;
        }

        const parsed = chatBodySchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.issues[0]?.message ?? "Invalid chat message",
          });
          return;
        }

        const rateKey = `${match.id}:${req.user!.id}`;
        const rate = limiter.check(rateKey);
        if (!rate.allowed) {
          res.setHeader(
            "Retry-After",
            String(Math.max(1, Math.ceil(rate.retryAfterMs / 1000)))
          );
          res.status(429).json({
            error: "Slow down! Limit is 5 messages per 10 seconds.",
            retryAfterMs: rate.retryAfterMs,
          });
          return;
        }

        const mod = await moderateChatMessage(parsed.data.text, options.llm);
        if (!mod.allowed) {
          res.status(422).json({
            error: "Message blocked by moderation",
            reason: mod.reason ?? "Abusive content is not allowed.",
            source: mod.source,
          });
          return;
        }

        const message = await options.chatStore.create({
          matchId: match.id,
          userId: req.user!.id,
          userName: req.user!.name,
          userRole: req.user!.role,
          text: parsed.data.text,
        });

        if (options.onMessageCreated) {
          await options.onMessageCreated(match.id, message);
        }

        res.status(201).json({ message });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
