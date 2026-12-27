import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { signAuthToken } from "./jwt.js";
import { requireAdmin, requireAuth } from "./middleware.js";
import {
  DuplicateEmailError,
  type UserRecord,
  type UserRole,
  type UserStore,
} from "./types.js";

class InMemoryUserStore implements UserStore {
  private users: UserRecord[] = [];

  async findByEmail(email: string): Promise<UserRecord | null> {
    const normalized = email.trim().toLowerCase();
    return this.users.find((u) => u.email === normalized) ?? null;
  }

  async findById(id: string): Promise<UserRecord | null> {
    return this.users.find((u) => u.id === id) ?? null;
  }

  async create(input: {
    email: string;
    passwordHash: string;
    name: string;
    role: UserRole;
  }): Promise<UserRecord> {
    const normalized = input.email.trim().toLowerCase();
    if (this.users.some((u) => u.email === normalized)) {
      throw new DuplicateEmailError();
    }
    const record: UserRecord = {
      id: crypto.randomUUID(),
      email: normalized,
      passwordHash: input.passwordHash,
      name: input.name.trim(),
      role: input.role,
      createdAt: new Date().toISOString(),
    };
    this.users.push(record);
    return record;
  }
}

describe("auth routes and role middleware", () => {
  it("signs up a fan user, ignores client-supplied admin role, and omits password hash", async () => {
    const app = createApp({ userStore: new InMemoryUserStore() });

    const res = await request(app).post("/api/auth/signup").send({
      email: "Virat@Example.com",
      password: "secretpassword",
      name: "Virat Fan",
      role: "admin",
    });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.email).toBe("virat@example.com");
    expect(res.body.user.role).toBe("fan");
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.user.password_hash).toBeUndefined();
  });

  it("rejects duplicate emails with 409", async () => {
    const app = createApp({ userStore: new InMemoryUserStore() });

    const first = await request(app).post("/api/auth/signup").send({
      email: "fan@krikbuzz.live",
      password: "password123",
      name: "Fan One",
    });
    expect(first.status).toBe(201);

    const dup = await request(app).post("/api/auth/signup").send({
      email: "fan@krikbuzz.live",
      password: "password123",
      name: "Fan Two",
    });
    expect(dup.status).toBe(409);
  });

  it("logs in valid users and rejects bad credentials with 401", async () => {
    const store = new InMemoryUserStore();
    const app = createApp({ userStore: store });

    await request(app).post("/api/auth/signup").send({
      email: "rohit@krikbuzz.live",
      password: "correcthorsebattery",
      name: "Rohit Fan",
    });

    const bad = await request(app).post("/api/auth/login").send({
      email: "rohit@krikbuzz.live",
      password: "wrongpassword",
    });
    expect(bad.status).toBe(401);

    const good = await request(app).post("/api/auth/login").send({
      email: "rohit@krikbuzz.live",
      password: "correcthorsebattery",
    });
    expect(good.status).toBe(200);
    expect(good.body.token).toBeTruthy();
    expect(good.body.user.email).toBe("rohit@krikbuzz.live");
  });

  it("enforces bearer auth on /api/auth/me", async () => {
    const store = new InMemoryUserStore();
    const app = createApp({ userStore: store });

    const noToken = await request(app).get("/api/auth/me");
    expect(noToken.status).toBe(401);

    const badToken = await request(app)
      .get("/api/auth/me")
      .set("Authorization", "Bearer not-a-real-token");
    expect(badToken.status).toBe(401);

    const signup = await request(app).post("/api/auth/signup").send({
      email: "bumrah@krikbuzz.live",
      password: "yorkerpassword",
      name: "Bumrah Fan",
    });

    const me = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${signup.body.token}`);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe("bumrah@krikbuzz.live");
  });

  it("enforces admin role server-side", async () => {
    const testApp = express();
    testApp.post("/admin-only", requireAuth, requireAdmin, (_req, res) => {
      res.json({ ok: true });
    });

    const fanToken = signAuthToken({
      sub: "u1",
      email: "fan@test.com",
      name: "Fan",
      role: "fan",
    });
    const adminToken = signAuthToken({
      sub: "u2",
      email: "admin@test.com",
      name: "Admin",
      role: "admin",
    });

    const unauth = await request(testApp).post("/admin-only");
    expect(unauth.status).toBe(401);

    const fanRes = await request(testApp)
      .post("/admin-only")
      .set("Authorization", `Bearer ${fanToken}`);
    expect(fanRes.status).toBe(403);

    const adminRes = await request(testApp)
      .post("/admin-only")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body).toEqual({ ok: true });
  });

  it("seeds compatible bcrypt hashes for admin verification", async () => {
    const store = new InMemoryUserStore();
    await store.create({
      email: "admin@krikbuzz.live",
      passwordHash: await bcrypt.hash("supersecret", 10),
      name: "Match Admin",
      role: "admin",
    });

    const app = createApp({ userStore: store });
    const res = await request(app).post("/api/auth/login").send({
      email: "admin@krikbuzz.live",
      password: "supersecret",
    });

    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe("admin");
  });

  it("supports Google OAuth signup/login, links existing email, and rejects invalid tokens", async () => {
    const store = new InMemoryUserStore();
    const app = createApp({
      userStore: store,
      googleClientId: "test-google-client.apps.googleusercontent.com",
      verifyGoogle: async (token, clientId) => {
        if (token === "bad-token-xyz") {
          throw new Error("Google token audience mismatch");
        }
        expect(clientId).toBe("test-google-client.apps.googleusercontent.com");
        return {
          sub: "google-sub-123",
          email: "kohli@gmail.com",
          name: "Virat K",
          emailVerified: true,
        };
      },
    });

    const cfg = await request(app).get("/api/auth/config");
    expect(cfg.status).toBe(200);
    expect(cfg.body).toEqual({
      googleEnabled: true,
      googleClientId: "test-google-client.apps.googleusercontent.com",
    });

    const bad = await request(app)
      .post("/api/auth/google")
      .send({ credential: "bad-token-xyz" });
    expect(bad.status).toBe(401);

    // First Google sign-in creates a fan account
    const first = await request(app)
      .post("/api/auth/google")
      .send({ credential: "valid-google-id-token" });
    expect(first.status).toBe(200);
    expect(first.body.user.email).toBe("kohli@gmail.com");
    expect(first.body.user.role).toBe("fan");
    expect(first.body.token).toBeTruthy();

    // Second Google sign-in returns the same user id
    const second = await request(app)
      .post("/api/auth/google")
      .send({ credential: "valid-google-id-token" });
    expect(second.status).toBe(200);
    expect(second.body.user.id).toBe(first.body.user.id);
  });
});
