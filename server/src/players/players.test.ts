import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { aggregatePlayerStats, PLAYERS_DATA } from "./data.js";

describe("international players API", () => {
  it("contains full 11+ international squads only (no franchise teams)", async () => {
    const app = createApp();
    const all = await request(app).get("/api/players");
    expect(all.status).toBe(200);
    expect(all.body.players.length).toBe(PLAYERS_DATA.length);

    const allowedTeams = ["IND", "AUS", "ENG", "SA", "NZ", "PAK", "SL"];
    for (const code of allowedTeams) {
      const count = PLAYERS_DATA.filter((p) => p.teamShort === code).length;
      expect(count).toBeGreaterThanOrEqual(11);
    }

    // No franchise team codes
    expect(
      PLAYERS_DATA.some((p) => (p.teamShort as string) === "MI" || (p.teamShort as string) === "CSK")
    ).toBe(false);

    const pak = await request(app).get("/api/players?team=PAK");
    expect(pak.status).toBe(200);
    expect(pak.body.players.length).toBeGreaterThanOrEqual(11);

    const search = await request(app).get("/api/players?q=williamson");
    expect(search.status).toBe(200);
    expect(search.body.players).toHaveLength(1);
    expect(search.body.players[0].teamShort).toBe("NZ");
  });

  it("computes accurate aggregate career stats across formats", () => {
    const kohli = PLAYERS_DATA.find((p) => p.slug === "virat-kohli")!;
    const agg = aggregatePlayerStats(kohli);
    expect(agg.runs).toBe(kohli.stats.ODI.runs + kohli.stats.Test.runs + kohli.stats.T20I.runs);
    expect(agg.hundreds).toBe(kohli.stats.ODI.hundreds + kohli.stats.Test.hundreds + kohli.stats.T20I.hundreds);
    expect(agg.highestScore).toBe("254*");
  });
});
