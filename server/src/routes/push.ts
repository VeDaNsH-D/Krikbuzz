import { Router } from "express";
import { z } from "zod";
import { type AuthenticatedRequest, optionalAuth } from "../auth/middleware.js";
import type { WicketPushService } from "../notifications/pushService.js";

const subscribeSchema = z.object({
  subscription: z.object({
    endpoint: z.string().url(),
    keys: z.object({
      p256dh: z.string().min(1),
      auth: z.string().min(1),
    }),
  }),
});

export function createPushRouter(pushService: WicketPushService): Router {
  const router = Router();

  router.get("/push/config", (_req, res) => {
    res.json({
      enabled: pushService.isEnabled(),
      publicKey: pushService.getPublicKey(),
    });
  });

  router.post(
    "/matches/:id/push/subscribe",
    optionalAuth,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const matchId = String(req.params.id);
        const parsed = subscribeSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: "Invalid push subscription payload",
          });
          return;
        }

        await pushService.subscribe(
          matchId,
          req.user?.id ?? null,
          parsed.data.subscription
        );
        res.status(201).json({ ok: true });
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete("/matches/:id/push/subscribe", async (req, res, next) => {
    try {
      const endpoint = typeof req.body?.endpoint === "string" ? req.body.endpoint : "";
      if (!endpoint) {
        res.status(400).json({ error: "endpoint is required" });
        return;
      }
      await pushService.unsubscribe(endpoint);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
