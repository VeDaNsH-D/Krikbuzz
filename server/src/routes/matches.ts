import crypto from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { requireAdmin, requireAuth } from "../auth/middleware.js";
import { buildScoreSnapshot, createInitialMatchState } from "../cricket/engine.js";
import { FORMAT_LIST, resolveFormat } from "../cricket/formats.js";
import type { MatchStore } from "../cricket/matchStore.js";
import { getTeamByNameOrShort, TEAM_LIST, VENUES } from "../cricket/teams.js";
import { SIMULATION_MODES } from "../simulator/generator.js";
import type { BallSimulatorService } from "../simulator/service.js";

const formatEnum = z.enum([
  "SUPER_OVER",
  "BLITZ_2",
  "MINI_5",
  "T10",
  "T20",
  "ODI",
]);

const modeEnum = z.enum([
  "balanced",
  "batting_paradise",
  "bowling_minefield",
  "thriller",
]);

const createMatchSchema = z.object({
  id: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]+$/i, "Match id must contain only letters, numbers, and hyphens")
    .max(40)
    .optional(),
  title: z.string().trim().min(3).max(120).optional(),
  format: formatEnum.default("T20"),
  teamA: z.string().trim().min(2).max(60).default("India"),
  teamB: z.string().trim().min(2).max(60).default("Australia"),
  venue: z.string().trim().min(2).max(120).default(VENUES[0]),
});

const deliveryEventSchema = z.object({
  runsOffBat: z.number().int().min(0).max(6).optional(),
  extraType: z.enum(["wide", "noball", "bye", "legbye"]).nullable().optional(),
  extraRuns: z.number().int().min(1).max(6).optional(),
  isWicket: z.boolean().optional(),
  wicketType: z.enum(["bowled", "caught", "lbw", "run out", "stumped"]).nullable().optional(),
  dismissedBatter: z.enum(["striker", "non_striker"]).optional(),
});

const simulateSchema = z
  .object({
    action: z
      .enum(["ball", "over", "start_auto", "stop_auto", "reset", "configure"])
      .default("ball"),
    mode: modeEnum.optional(),
    intervalMs: z.number().int().min(300).max(10_000).optional(),
    autoLoop: z.boolean().optional(),
    format: formatEnum.optional(),
    teamA: z.string().trim().min(2).max(60).optional(),
    teamB: z.string().trim().min(2).max(60).optional(),
    venue: z.string().trim().min(2).max(120).optional(),
    event: deliveryEventSchema.optional(),
  })
  .default({ action: "ball" });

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

export function createMatchesRouter(
  matchStore: MatchStore,
  simulator: BallSimulatorService
): Router {
  const router = Router();

  router.get("/meta/options", (_req, res) => {
    res.json({
      formats: FORMAT_LIST,
      teams: TEAM_LIST,
      venues: VENUES,
      modes: SIMULATION_MODES,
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

  router.post("/", requireAuth, requireAdmin, async (req, res, next) => {
    try {
      const parsed = createMatchSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message ?? "Invalid match payload",
          issues: parsed.error.issues,
        });
        return;
      }

      const spec = resolveFormat(parsed.data.format);
      const teamA = getTeamByNameOrShort(parsed.data.teamA);
      const teamB = getTeamByNameOrShort(parsed.data.teamB);
      const id = (parsed.data.id ?? `${teamA.shortName}-${teamB.shortName}-${crypto.randomBytes(3).toString("hex")}`).toLowerCase();

      const existing = await matchStore.getMatchById(id);
      if (existing) {
        res.status(409).json({ error: `Match "${id}" already exists` });
        return;
      }

      const state = createInitialMatchState({
        format: spec.id,
        teamA: teamA.name,
        teamB: teamB.name,
        teamAShort: teamA.shortName,
        teamBShort: teamB.shortName,
        cycleNumber: 1,
      });

      const match = await matchStore.createMatch({
        id,
        title: parsed.data.title ?? `${teamA.name} vs ${teamB.name} · ${spec.label}`,
        format: spec.id,
        oversPerInnings: spec.oversPerInnings,
        teamA: teamA.name,
        teamB: teamB.name,
        teamAShort: teamA.shortName,
        teamBShort: teamB.shortName,
        venue: parsed.data.venue,
        isDemo: false,
        state,
      });

      res.status(201).json({ match: toMatchSummary(match) });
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
          simulator: simulator.getConfig(match.id),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.get("/:id/simulator", async (req, res, next) => {
    try {
      const match = await matchStore.getMatchById(req.params.id);
      if (!match) {
        res.status(404).json({ error: "Match not found" });
        return;
      }
      res.json({
        matchId: match.id,
        simulator: simulator.getConfig(match.id),
        modes: SIMULATION_MODES,
        formats: FORMAT_LIST,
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

  router.post(
    "/:id/simulate",
    requireAuth,
    requireAdmin,
    async (req, res, next) => {
      try {
        const matchId = String(req.params.id);
        const match = await matchStore.getMatchById(matchId);
        if (!match) {
          res.status(404).json({ error: "Match not found" });
          return;
        }

        const parsed = simulateSchema.safeParse(req.body ?? {});
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.issues[0]?.message ?? "Invalid simulate payload",
            issues: parsed.error.issues,
          });
          return;
        }

        const payload = parsed.data;
        if (payload.action === "start_auto") {
          const sim = simulator.startAuto(matchId, {
            intervalMs: payload.intervalMs,
            mode: payload.mode,
            autoLoop: payload.autoLoop,
          });
          res.json({ match: toMatchSummary(match), simulator: sim });
          return;
        }

        if (payload.action === "stop_auto") {
          const sim = simulator.stopAuto(matchId);
          res.json({ match: toMatchSummary(match), simulator: sim });
          return;
        }

        if (payload.action === "configure") {
          const sim = simulator.configure(matchId, {
            intervalMs: payload.intervalMs,
            mode: payload.mode,
            autoLoop: payload.autoLoop,
          });
          res.json({ match: toMatchSummary(match), simulator: sim });
          return;
        }

        if (payload.action === "reset") {
          const reset = await simulator.resetMatch(matchId, {
            format: payload.format,
            teamA: payload.teamA,
            teamB: payload.teamB,
            venue: payload.venue,
          });
          res.json({
            match: toMatchSummary(reset),
            balls: [],
            resetOccurred: true,
            simulator: simulator.getConfig(matchId),
          });
          return;
        }

        if (payload.action === "over") {
          const result = await simulator.simulateOver(matchId, payload.mode);
          res.json({
            match: toMatchSummary(result.match),
            balls: result.balls,
            ball: result.balls[result.balls.length - 1] ?? null,
            resetOccurred: result.resetOccurred,
            simulator: result.simulator,
          });
          return;
        }

        // Default: simulate one ball
        const result = await simulator.stepMatch(matchId, {
          event: payload.event,
          mode: payload.mode,
        });
        res.json({
          match: toMatchSummary(result.match),
          ball: result.balls[0] ?? null,
          balls: result.balls,
          resetOccurred: result.resetOccurred,
          simulator: result.simulator,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
