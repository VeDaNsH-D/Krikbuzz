import {
  applyDelivery,
  createInitialMatchState,
  startSecondInnings,
} from "../cricket/engine.js";
import { resolveFormat } from "../cricket/formats.js";
import type { MatchStore } from "../cricket/matchStore.js";
import { getTeamByNameOrShort } from "../cricket/teams.js";
import type {
  BallRecord,
  DeliveryEvent,
  MatchRecord,
  MatchState,
} from "../cricket/types.js";
import { generateRandomDelivery, type SimulationMode } from "./generator.js";

export interface SimulatorHooks {
  onBallRecorded?: (ball: BallRecord, match: MatchRecord) => void | Promise<void>;
  onOverCompleted?: (info: {
    matchId: string;
    cycleNumber: number;
    innings: 1 | 2;
    overNumber: number;
    overRuns: number;
  }) => void | Promise<void>;
  onInningsEnded?: (info: {
    matchId: string;
    cycleNumber: number;
    innings: 1 | 2;
    match: MatchRecord;
  }) => void | Promise<void>;
  onMatchReset?: (match: MatchRecord) => void | Promise<void>;
}

export interface SimulatorMatchConfig {
  running: boolean;
  intervalMs: number;
  mode: SimulationMode;
  autoLoop: boolean;
}

export interface SimulateResult {
  balls: BallRecord[];
  match: MatchRecord;
  resetOccurred: boolean;
  simulator: SimulatorMatchConfig;
}

const MIN_INTERVAL_MS = 300;
const MAX_INTERVAL_MS = 10_000;

function clampInterval(ms: number | undefined, fallback: number): number {
  if (!ms || !Number.isFinite(ms)) return fallback;
  return Math.min(MAX_INTERVAL_MS, Math.max(MIN_INTERVAL_MS, Math.round(ms)));
}

export class BallSimulatorService {
  private timers = new Map<string, NodeJS.Timeout>();
  private configs = new Map<string, SimulatorMatchConfig>();
  private inFlight = new Set<string>();
  private hooks: SimulatorHooks;

  constructor(
    private matchStore: MatchStore,
    hooks: SimulatorHooks = {}
  ) {
    this.hooks = hooks;
  }

  setHooks(hooks: SimulatorHooks): void {
    this.hooks = { ...this.hooks, ...hooks };
  }

  getConfig(matchId: string): SimulatorMatchConfig {
    return (
      this.configs.get(matchId) ?? {
        running: this.timers.has(matchId),
        intervalMs: 2500,
        mode: "balanced",
        autoLoop: matchId === "demo",
      }
    );
  }

  configure(
    matchId: string,
    patch: { intervalMs?: number; mode?: SimulationMode; autoLoop?: boolean }
  ): SimulatorMatchConfig {
    const current = this.getConfig(matchId);
    const updated: SimulatorMatchConfig = {
      running: current.running,
      intervalMs: clampInterval(patch.intervalMs, current.intervalMs),
      mode: patch.mode ?? current.mode,
      autoLoop: patch.autoLoop ?? current.autoLoop,
    };
    this.configs.set(matchId, updated);

    // Restart active timer so new interval applies immediately
    if (this.timers.has(matchId) && patch.intervalMs !== undefined) {
      this.stopAuto(matchId);
      this.startAuto(matchId, updated);
    }

    return updated;
  }

  startAuto(
    matchId: string,
    options: { intervalMs?: number; mode?: SimulationMode; autoLoop?: boolean } = {}
  ): SimulatorMatchConfig {
    this.stopAuto(matchId);

    const existing = this.getConfig(matchId);
    const config: SimulatorMatchConfig = {
      running: true,
      intervalMs: clampInterval(options.intervalMs, existing.intervalMs),
      mode: options.mode ?? existing.mode,
      autoLoop: options.autoLoop ?? (existing.autoLoop || matchId === "demo"),
    };
    this.configs.set(matchId, config);

    const timer = setInterval(() => {
      void this.stepMatch(matchId, { allowAutoLoop: config.autoLoop }).catch((err) => {
        console.error(`[sim:${matchId}] Tick failed:`, err instanceof Error ? err.message : err);
      });
    }, config.intervalMs);

    this.timers.set(matchId, timer);
    return config;
  }

  stopAuto(matchId: string): SimulatorMatchConfig {
    const timer = this.timers.get(matchId);
    if (timer) {
      clearInterval(timer);
      this.timers.delete(matchId);
    }
    const existing = this.getConfig(matchId);
    const updated: SimulatorMatchConfig = { ...existing, running: false };
    this.configs.set(matchId, updated);
    return updated;
  }

  stopAll(): void {
    for (const matchId of Array.from(this.timers.keys())) {
      this.stopAuto(matchId);
    }
  }

  async ensureDemoMatch(format?: string): Promise<MatchRecord> {
    const existing = await this.matchStore.getMatchById("demo");
    if (existing) return existing;

    const spec = resolveFormat(format);
    const state = createInitialMatchState({
      format: spec.id,
      teamA: "India",
      teamB: "Australia",
      teamAShort: "IND",
      teamBShort: "AUS",
      cycleNumber: 1,
    });

    return this.matchStore.createMatch({
      id: "demo",
      title: "India vs Australia · Live Demo",
      format: spec.id,
      oversPerInnings: spec.oversPerInnings,
      teamA: "India",
      teamB: "Australia",
      teamAShort: "IND",
      teamBShort: "AUS",
      venue: "Wankhede Stadium, Mumbai",
      isDemo: true,
      state,
    });
  }

  async resetMatch(
    matchId: string,
    options: {
      format?: string;
      teamA?: string;
      teamB?: string;
      venue?: string;
    } = {}
  ): Promise<MatchRecord> {
    const match = await this.matchStore.getMatchById(matchId);
    if (!match) {
      throw new Error(`Match ${matchId} not found`);
    }

    const spec = resolveFormat(options.format ?? match.format);
    const teamA = options.teamA ? getTeamByNameOrShort(options.teamA) : getTeamByNameOrShort(match.teamA);
    const teamB = options.teamB ? getTeamByNameOrShort(options.teamB) : getTeamByNameOrShort(match.teamB);

    // Keep seq monotonically increasing while advancing cycleNumber
    const nextCycle = match.cycleNumber + 1;
    const freshState: MatchState = createInitialMatchState({
      format: spec.id,
      teamA: teamA.name,
      teamB: teamB.name,
      teamAShort: teamA.shortName,
      teamBShort: teamB.shortName,
      cycleNumber: nextCycle,
      // Alternate who bats first each cycle for variety
      firstInningsTeam: nextCycle % 2 === 1 ? "teamA" : "teamB",
    });

    const updated = await this.matchStore.updateMatchState(matchId, freshState);
    if (this.hooks.onMatchReset) {
      await this.hooks.onMatchReset(updated);
    }
    return updated;
  }

  async stepMatch(
    matchId: string,
    options: {
      event?: DeliveryEvent;
      mode?: SimulationMode;
      allowAutoLoop?: boolean;
    } = {}
  ): Promise<SimulateResult> {
    if (this.inFlight.has(matchId)) {
      const current = await this.matchStore.getMatchById(matchId);
      if (!current) throw new Error(`Match ${matchId} not found`);
      return {
        balls: [],
        match: current,
        resetOccurred: false,
        simulator: this.getConfig(matchId),
      };
    }

    this.inFlight.add(matchId);
    try {
      let match = await this.matchStore.getMatchById(matchId);
      if (!match) {
        throw new Error(`Match ${matchId} not found`);
      }

      const config = this.getConfig(matchId);
      let resetOccurred = false;

      // Auto-loop completed demo matches onto a new cycle while keeping seq monotonic
      if (match.state.status === "completed") {
        if (options.allowAutoLoop ?? (match.isDemo || config.autoLoop)) {
          match = await this.resetMatch(matchId);
          resetOccurred = true;
        } else {
          return {
            balls: [],
            match,
            resetOccurred: false,
            simulator: config,
          };
        }
      }

      let state = match.state;
      if (state.status === "innings_break") {
        state = startSecondInnings(state);
      }

      const mode = options.mode ?? config.mode;
      const event = options.event ?? generateRandomDelivery(mode);
      const outcome = applyDelivery(state, event);

      const savedBall = await this.matchStore.recordBall(
        matchId,
        outcome.nextState,
        outcome.ball
      );
      const updatedMatch = (await this.matchStore.getMatchById(matchId))!;

      if (this.hooks.onBallRecorded) {
        await this.hooks.onBallRecorded(savedBall, updatedMatch);
      }

      if (
        outcome.overCompleted &&
        outcome.completedOverNumber !== null &&
        outcome.completedOverRuns !== null &&
        this.hooks.onOverCompleted
      ) {
        await this.hooks.onOverCompleted({
          matchId,
          cycleNumber: savedBall.cycleNumber,
          innings: savedBall.innings,
          overNumber: outcome.completedOverNumber,
          overRuns: outcome.completedOverRuns,
        });
      }

      if (
        outcome.inningsEnded &&
        outcome.endedInningsNumber !== null &&
        this.hooks.onInningsEnded
      ) {
        await this.hooks.onInningsEnded({
          matchId,
          cycleNumber: savedBall.cycleNumber,
          innings: outcome.endedInningsNumber,
          match: updatedMatch,
        });
      }

      return {
        balls: [savedBall],
        match: updatedMatch,
        resetOccurred,
        simulator: this.getConfig(matchId),
      };
    } finally {
      this.inFlight.delete(matchId);
    }
  }

  async simulateOver(
    matchId: string,
    mode?: SimulationMode
  ): Promise<SimulateResult> {
    const balls: BallRecord[] = [];
    let lastMatch = await this.matchStore.getMatchById(matchId);
    if (!lastMatch) throw new Error(`Match ${matchId} not found`);

    let resetOccurred = false;
    let safety = 0;

    while (safety < 15) {
      safety += 1;
      const res = await this.stepMatch(matchId, { mode, allowAutoLoop: safety === 1 });
      balls.push(...res.balls);
      lastMatch = res.match;
      if (res.resetOccurred) resetOccurred = true;

      if (res.balls.length === 0) break;
      const last = res.balls[res.balls.length - 1];
      if (
        lastMatch.state.status === "innings_break" ||
        lastMatch.state.status === "completed" ||
        (last.isLegal && last.ballInOver === 6)
      ) {
        break;
      }
    }

    return {
      balls,
      match: lastMatch,
      resetOccurred,
      simulator: this.getConfig(matchId),
    };
  }
}
