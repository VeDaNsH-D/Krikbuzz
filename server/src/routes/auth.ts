import bcrypt from "bcryptjs";
import { Router } from "express";
import { z } from "zod";
import { signAuthToken } from "../auth/jwt.js";
import { type AuthenticatedRequest, requireAuth } from "../auth/middleware.js";
import {
  DuplicateEmailError,
  toPublicUser,
  type UserStore,
} from "../auth/types.js";

const signupSchema = z.object({
  email: z.string().trim().email("Please provide a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  name: z.string().trim().min(1, "Name is required").max(80, "Name is too long"),
});

const loginSchema = z.object({
  email: z.string().trim().email("Please provide a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export function createAuthRouter(userStore: UserStore): Router {
  const router = Router();

  router.post("/signup", async (req, res, next) => {
    try {
      const parsed = signupSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message ?? "Invalid signup payload",
          issues: parsed.error.issues,
        });
        return;
      }

      const email = parsed.data.email.toLowerCase();
      const existing = await userStore.findByEmail(email);
      if (existing) {
        res.status(409).json({ error: "An account with this email already exists." });
        return;
      }

      const passwordHash = await bcrypt.hash(parsed.data.password, 10);

      // Always assign 'fan' on public signup regardless of request body
      const user = await userStore.create({
        email,
        passwordHash,
        name: parsed.data.name,
        role: "fan",
      });

      const token = signAuthToken({
        sub: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      });

      res.status(201).json({ token, user: toPublicUser(user) });
    } catch (err) {
      if (err instanceof DuplicateEmailError) {
        res.status(409).json({ error: err.message });
        return;
      }
      next(err);
    }
  });

  router.post("/login", async (req, res, next) => {
    try {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message ?? "Invalid login payload",
          issues: parsed.error.issues,
        });
        return;
      }

      const email = parsed.data.email.toLowerCase();
      const user = await userStore.findByEmail(email);
      if (!user) {
        res.status(401).json({ error: "Invalid email or password" });
        return;
      }

      const ok = await bcrypt.compare(parsed.data.password, user.passwordHash);
      if (!ok) {
        res.status(401).json({ error: "Invalid email or password" });
        return;
      }

      const token = signAuthToken({
        sub: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      });

      res.json({ token, user: toPublicUser(user) });
    } catch (err) {
      next(err);
    }
  });

  router.get("/me", requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = await userStore.findById(req.user!.id);
      if (!user) {
        res.status(401).json({ error: "User no longer exists" });
        return;
      }
      res.json({ user: toPublicUser(user) });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
