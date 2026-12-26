import { Router } from "express";
import { buildScoreSnapshot } from "../cricket/engine.js";
import { FORMAT_LIST } from "../cricket/formats.js";
import type { MatchStore } from "../cricket/matchStore.js";
import { TEAM_LIST, VENUES } from "../cricket/teams.js";

function toMatchSummary(match: Awaited<ReturnType<MatchStore["getMatchById"]>>) {
  if (!match) return null;
  const scorecard = buildScoreSnapshot(match.state);
  return {
    id: match.id,
    title: match.title,
    format: match.format,
    oversPerInnings: match.oversPerInnings,
    teamA: match.teamA,
    teamB: match.teamB,
    teamAShort: match.teamAShort,
    teamBShort: match.teamBShort,
    venue: match.venue,
    status: match.status,
    currentInnings: match.currentInnings,
    lastSeq: match.lastSeq,
    cycleNumber: match.cycleNumber,
    resultText: match.resultText,
    isDemo: match.isDemo,
    scorecard,
    updatedAt: match.updatedAt,
  };
}

export function createMatchesRouter(matchStore: MatchStore): Router {
  const router = Router();

  router.get("/meta/options", (_req, res) => {
    res.json({
      formats: FORMAT_LIST,
      teams: TEAM_LIST,
      venues: VENUES,
    });
  });

  router.get("/", async (_req, res, next) => {
    try {
      const matches = await matchStore.listMatches();
      res.json({ matches: matches.map((m) => toMatchSummary(m)) });
    } catch (err) {
      next(err);
    }
  });

  router.get("/:id", async (req, res, next) => {
    try {
      const match = await matchStore.getMatchById(req.params.id);
      if (!match) {
        res.status(404).json({ error: "Match not found" });
        return;
      }
      res.json({
        match: {
          ...toMatchSummary(match),
          state: match.state,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.get("/:id/balls", async (req, res, next) => {
    try {
      const match = await matchStore.getMatchById(req.params.id);
      if (!match) {
        res.status(404).json({ error: "Match not found" });
        return;
      }

      const rawSince = req.query.since;
      let since = 0;
      if (rawSince !== undefined && rawSince !== "") {
        const parsed = Number(rawSince);
        if (!Number.isInteger(parsed) || parsed < 0) {
          res.status(400).json({ error: "since must be a non-negative integer" });
          return;
        }
        since = parsed;
      }

      const balls = await matchStore.getBallsSince(match.id, since);
      res.json({ balls });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
