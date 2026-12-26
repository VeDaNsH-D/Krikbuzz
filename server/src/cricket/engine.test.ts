import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { InMemoryMatchStore } from "../testing/inMemoryMatchStore.js";
import {
  applyDelivery,
  computeScoreSummaryFromBalls,
  createInitialMatchState,
  startSecondInnings,
} from "./engine.js";

describe("cricket match engine", () => {
  it("tracks legal balls only for overs and counts wides/noballs as extras", () => {
    let state = createInitialMatchState({
      format: "BLITZ_2",
      teamA: "India",
      teamB: "Australia",
    });

    // Legal dot
    let out = applyDelivery(state, { runsOffBat: 0 });
    state = out.nextState;
    expect(out.ball.displayOver).toBe("0.1");
    expect(out.ball.isLegal).toBe(true);

    // Wide does not advance legal balls or striker balls faced
    const strikerBefore = state.innings[1].striker;
    out = applyDelivery(state, { extraType: "wide", extraRuns: 1 });
    state = out.nextState;
    expect(out.ball.isLegal).toBe(false);
    expect(state.innings[1].legalBalls).toBe(1);
    expect(state.innings[1].overs).toBe("0.1");
    expect(state.innings[1].runs).toBe(1);
    expect(state.innings[1].extras.wides).toBe(1);
    expect(state.innings[1].batters[strikerBefore].balls).toBe(1);

    // No-ball with 4 off the bat credits batter & extras, stays illegal
    out = applyDelivery(state, { extraType: "noball", extraRuns: 1, runsOffBat: 4 });
    state = out.nextState;
    expect(out.ball.isLegal).toBe(false);
    expect(state.innings[1].legalBalls).toBe(1);
    expect(state.innings[1].runs).toBe(6); // 1 wide + 1 nb + 4 bat
    expect(state.innings[1].batters[strikerBefore].runs).toBe(4);
    expect(state.innings[1].batters[strikerBefore].fours).toBe(1);
    expect(state.innings[1].extras.noBalls).toBe(1);

    // Leg-bye advances legal balls without crediting batter or bowler runs
    out = applyDelivery(state, { extraType: "legbye", extraRuns: 2 });
    state = out.nextState;
    expect(out.ball.isLegal).toBe(true);
    expect(state.innings[1].legalBalls).toBe(2);
    expect(state.innings[1].overs).toBe("0.2");
    expect(state.innings[1].runs).toBe(8);
    expect(state.innings[1].bowlers[out.ball.bowler].runsConceded).toBe(6);
  });

  it("rotates strike on odd runs and at end of over, and computes accurate run rate", () => {
    let state = createInitialMatchState({
      format: "BLITZ_2",
      teamA: "India",
      teamB: "Australia",
    });

    const opener1 = state.innings[1].striker;
    const opener2 = state.innings[1].nonStriker;

    // 1 run swaps strike
    state = applyDelivery(state, { runsOffBat: 1 }).nextState;
    expect(state.innings[1].striker).toBe(opener2);

    // Finish over with dots and a four
    state = applyDelivery(state, { runsOffBat: 4 }).nextState;
    state = applyDelivery(state, { runsOffBat: 0 }).nextState;
    state = applyDelivery(state, { runsOffBat: 0 }).nextState;
    state = applyDelivery(state, { runsOffBat: 0 }).nextState;
    const endOver = applyDelivery(state, { runsOffBat: 1 });
    state = endOver.nextState;

    expect(endOver.overCompleted).toBe(true);
    expect(endOver.completedOverNumber).toBe(1);
    expect(endOver.completedOverRuns).toBe(6);
    expect(state.innings[1].overs).toBe("1.0");
    expect(state.innings[1].runRate).toBe(6);
    // Double swap on last ball (odd run + end of over) keeps opener2 on strike
    expect(state.innings[1].striker).toBe(opener2);
    expect(opener1).not.toBe(opener2);
  });

  it("handles wickets, Super Over 2-wicket innings end, chase completion, and result text", () => {
    let state = createInitialMatchState({
      format: "SUPER_OVER",
      teamA: "India",
      teamB: "Australia",
    });

    // India hits 6 then loses 2 wickets -> innings break with target 7
    state = applyDelivery(state, { runsOffBat: 6 }).nextState;
    state = applyDelivery(state, { isWicket: true, wicketType: "bowled" }).nextState;
    const allOut = applyDelivery(state, { isWicket: true, wicketType: "run out" });
    state = allOut.nextState;

    expect(allOut.inningsEnded).toBe(true);
    expect(state.status).toBe("innings_break");
    expect(state.target).toBe(7);

    // Run out should NOT credit bowler wicket
    const bowlerName = allOut.ball.bowler;
    expect(state.innings[1].bowlers[bowlerName].wickets).toBe(1);

    // Start 2nd innings and chase in 2 balls
    state = startSecondInnings(state);
    state = applyDelivery(state, { runsOffBat: 4 }).nextState;
    const win = applyDelivery(state, { runsOffBat: 4 });
    state = win.nextState;

    expect(win.matchEnded).toBe(true);
    expect(state.status).toBe("completed");
    expect(state.winningTeam).toBe("Australia");
    expect(state.resultText).toContain("Australia won by 2 wickets");
  });

  it("serves GET /api/matches and GET /api/matches/:id/balls?since=<seq> in order", async () => {
    const store = new InMemoryMatchStore();
    let state = createInitialMatchState({
      format: "BLITZ_2",
      teamA: "India",
      teamB: "Australia",
    });
    await store.createMatch({
      id: "demo",
      title: "India vs Australia",
      format: "BLITZ_2",
      oversPerInnings: 2,
      teamA: "India",
      teamB: "Australia",
      teamAShort: "IND",
      teamBShort: "AUS",
      venue: "Wankhede",
      isDemo: true,
      state,
    });

    const recorded = [];
    for (const runs of [1, 4, 0, 6]) {
      const outcome = applyDelivery(state, { runsOffBat: runs });
      state = outcome.nextState;
      recorded.push(await store.recordBall("demo", state, outcome.ball));
    }

    const summary = computeScoreSummaryFromBalls(recorded);
    expect(summary).toEqual({
      runs: 11,
      wickets: 0,
      legalBalls: 4,
      overs: "0.4",
      runRate: 16.5,
      extras: 0,
    });

    const app = createApp({ matchStore: store });

    const matchesRes = await request(app).get("/api/matches");
    expect(matchesRes.status).toBe(200);
    expect(matchesRes.body.matches).toHaveLength(1);
    expect(matchesRes.body.matches[0].id).toBe("demo");
    expect(matchesRes.body.matches[0].scorecard.runs).toBe(11);

    const replayRes = await request(app).get("/api/matches/demo/balls?since=2");
    expect(replayRes.status).toBe(200);
    expect(replayRes.body.balls.map((b: { seq: number }) => b.seq)).toEqual([3, 4]);

    const badSince = await request(app).get("/api/matches/demo/balls?since=-1");
    expect(badSince.status).toBe(400);
  });
});
