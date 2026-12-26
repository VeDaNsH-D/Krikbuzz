import { Router } from "express";
import { z } from "zod";
import { askTheMatch } from "../ai/askMatch.js";
import type { LlmClient } from "../ai/llmClient.js";
import type { InningsSummaryStore } from "../ai/summaryStore.js";
import type { MatchStore } from "../cricket/matchStore.js";

const askSchema = z.object({
  question: z
    .string()
    .trim()
    .min(2, "Please enter a question")
    .max(300, "Question is too long"),
});

export function createAiRouter(options: {
  matchStore: MatchStore;
  summaryStore: InningsSummaryStore;
  llm?: LlmClient;
}): Router {
  const router = Router({ mergeParams: true });

  router.post("/ask", async (req, res, next) => {
    try {
      const matchId = String((req.params as Record<string, string>).id);
      const match = await options.matchStore.getMatchById(matchId);
      if (!match) {
        res.status(404).json({ error: "Match not found" });
        return;
      }

      const parsed = askSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message ?? "Invalid question payload",
        });
        return;
      }

      const cycleBalls = await options.matchStore.getCycleBalls(
        match.id,
        match.cycleNumber
      );

      const result = await askTheMatch(
        parsed.data.question,
        match,
        cycleBalls,
        options.llm
      );

      res.json({
        answer: result.answer,
        grounded: result.grounded,
        source: result.source,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get("/summaries", async (req, res, next) => {
    try {
      const matchId = String((req.params as Record<string, string>).id);
      const match = await options.matchStore.getMatchById(matchId);
      if (!match) {
        res.status(404).json({ error: "Match not found" });
        return;
      }

      const summaries = await options.summaryStore.listByMatch(
        match.id,
        match.cycleNumber
      );
      res.json({ summaries });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
