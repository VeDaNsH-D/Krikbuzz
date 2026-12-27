import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { aggregatePlayerStats, PLAYERS_DATA } from "./data.js";

describe("players API", () => {
  it("lists all players and filters by team/search", async () => {
    const app = createApp();
    const all = await request(app).get("/api/players");
    expect(all.status).toBe(200);
    expect(all.body.players.length).toBe(PLAYERS_DATA.length);

    const ind = await request(app).get("/api/players?team=IND");
    expect(ind.status).toBe(200);
    expect(ind.body.players.every((p: { teamShort: string }) => p.teamShort === "IND")).toBe(true);

    const search = await request(app).get("/api/players?q=kohli");
    expect(search.status).toBe(200);
    expect(search.body.players).toHaveLength(1);
    expect(search.body.players[0].slug).toBe("virat-kohli");
  });

  it("computes accurate aggregate career stats across formats", () => {
    const kohli = PLAYERS_DATA.find((p) => p.slug === "virat-kohli")!;
    const agg = aggregatePlayerStats(kohli);
    expect(agg.runs).toBe(kohli.stats.ODI.runs + kohli.stats.Test.runs + kohli.stats.T20I.runs);
    expect(agg.hundreds).toBe(kohli.stats.ODI.hundreds + kohli.stats.Test.hundreds + kohli.stats.T20I.hundreds);
    expect(agg.highestScore).toBe("254*");
  });
});
