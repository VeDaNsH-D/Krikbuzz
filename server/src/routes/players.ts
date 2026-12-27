import { Router } from "express";
import {
  aggregatePlayerStats,
  fetchPlayerPortrait,
  PLAYERS_DATA,
} from "../players/data.js";

export function createPlayersRouter(): Router {
  const router = Router();

  router.get("/", (req, res) => {
    const team = typeof req.query.team === "string" ? req.query.team.trim().toUpperCase() : "";
    const role = typeof req.query.role === "string" ? req.query.role.trim().toLowerCase() : "";
    const q = typeof req.query.q === "string" ? req.query.q.trim().toLowerCase() : "";

    const players = PLAYERS_DATA.filter((p) => {
      if (team && team !== "ALL" && p.teamShort !== team) return false;
      if (role && role !== "all" && p.role.toLowerCase() !== role) return false;
      if (q && !p.name.toLowerCase().includes(q) && !p.franchise.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    }).map((p) => ({
      ...p,
      allFormats: aggregatePlayerStats(p),
    }));

    res.json({ players });
  });

  router.get("/:slug", async (req, res) => {
    const slug = String(req.params.slug).toLowerCase();
    const player = PLAYERS_DATA.find((p) => p.slug === slug);
    if (!player) {
      res.status(404).json({ error: "Player not found" });
      return;
    }

    const photoUrl = await fetchPlayerPortrait(player.name);
    res.json({
      player: {
        ...player,
        photoUrl,
        allFormats: aggregatePlayerStats(player),
      },
    });
  });

  return router;
}
