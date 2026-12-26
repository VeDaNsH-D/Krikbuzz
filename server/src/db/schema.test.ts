import { describe, expect, it } from "vitest";
import { SCHEMA_SQL } from "./schema.js";

describe("SCHEMA_SQL", () => {
  it("defines all core tables and key constraints", () => {
    const requiredTables = [
      "users",
      "matches",
      "balls",
      "predictions",
      "chat_messages",
      "innings_summaries",
      "push_subscriptions",
    ];

    for (const table of requiredTables) {
      expect(SCHEMA_SQL).toContain(`CREATE TABLE IF NOT EXISTS ${table}`);
    }

    // Strict per-match sequence uniqueness and no double predictions
    expect(SCHEMA_SQL).toContain("UNIQUE (match_id, seq)");
    expect(SCHEMA_SQL).toContain(
      "UNIQUE (match_id, cycle_number, user_id, innings, over_number)"
    );
    expect(SCHEMA_SQL).toContain("CHECK (role IN ('fan', 'admin'))");
    expect(SCHEMA_SQL).toContain("CHECK (bucket IN ('0-5', '6-10', '11+'))");
  });
});
