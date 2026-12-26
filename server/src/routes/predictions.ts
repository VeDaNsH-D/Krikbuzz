import { Router } from "express";
import { z } from "zod";
import { type AuthenticatedRequest, requireAuth } from "../auth/middleware.js";
import type { MatchStore } from "../cricket/matchStore.js";
import { getNextOpenOver, isOverLocked } from "../predictions/scoring.js";
import {
  DuplicatePredictionError,
  type PredictionStore,
} from "../predictions/store.js";

const createPredictionSchema = z.object({
  innings: z.union([z.literal(1), z.literal(2)]),
  over: z.number().int().min(1, "Over must be a positive integer"),
  bucket: z.enum(["0-5", "6-10", "11+"]),
});

export function createPredictionsRouter(
  matchStore: MatchStore,
  predictionStore: PredictionStore
): Router {
  const router = Router({ mergeParams: true });

  router.post(
    "/predictions",
    requireAuth,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const matchId = String(req.params.id);
        const match = await matchStore.getMatchById(matchId);
        if (!match) {
          res.status(404).json({ error: "Match not found" });
          return;
        }

        const parsed = createPredictionSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.issues[0]?.message ?? "Invalid prediction payload",
            issues: parsed.error.issues,
          });
          return;
        }

        const { innings, over, bucket } = parsed.data;
        if (over > match.oversPerInnings) {
          res.status(400).json({
            error: `Over ${over} exceeds match length (${match.oversPerInnings} overs)`,
          });
          return;
        }

        const lock = isOverLocked(match, innings, over);
        if (lock.locked) {
          res.status(409).json({ error: lock.reason ?? "Predictions for this over are locked" });
          return;
        }

        const prediction = await predictionStore.create({
          matchId: match.id,
          cycleNumber: match.cycleNumber,
          userId: req.user!.id,
          innings,
          overNumber: over,
          bucket,
        });

        res.status(201).json({ prediction });
      } catch (err) {
        if (err instanceof DuplicatePredictionError) {
          res.status(409).json({ error: err.message });
          return;
        }
        next(err);
      }
    }
  );

  router.get(
    "/predictions/me",
    requireAuth,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const matchId = String(req.params.id);
        const match = await matchStore.getMatchById(matchId);
        if (!match) {
          res.status(404).json({ error: "Match not found" });
          return;
        }

        const predictions = await predictionStore.listByUser(
          match.id,
          match.cycleNumber,
          req.user!.id
        );
        res.json({
          predictions,
          nextOpenOver: getNextOpenOver(match),
        });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get("/leaderboard", async (req, res, next) => {
    try {
      const matchId = String((req.params as Record<string, string>).id);
      const match = await matchStore.getMatchById(matchId);
      if (!match) {
        res.status(404).json({ error: "Match not found" });
        return;
      }

      const leaderboard = await predictionStore.getLeaderboard(match.id);
      res.json({ leaderboard });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
