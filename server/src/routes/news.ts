import { Router } from "express";
import type { CricketNewsService } from "../news/service.js";

export function createNewsRouter(newsService: CricketNewsService): Router {
  const router = Router();

  router.get("/", async (_req, res, next) => {
    try {
      const hub = await newsService.getHub(false);
      res.json(hub);
    } catch (err) {
      next(err);
    }
  });

  router.post("/refresh", async (_req, res, next) => {
    try {
      const hub = await newsService.getHub(true);
      res.json(hub);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
