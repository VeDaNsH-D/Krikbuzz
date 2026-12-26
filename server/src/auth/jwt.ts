import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import type { AuthTokenPayload, UserRole } from "./types.js";

export function signAuthToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions["expiresIn"],
  });
}

export function verifyAuthToken(token: string): AuthTokenPayload {
  const decoded = jwt.verify(token, env.jwtSecret);
  if (typeof decoded !== "object" || decoded === null) {
    throw new Error("Invalid token payload");
  }

  const { sub, email, name, role } = decoded as Record<string, unknown>;
  if (
    typeof sub !== "string" ||
    typeof email !== "string" ||
    typeof name !== "string" ||
    (role !== "fan" && role !== "admin")
  ) {
    throw new Error("Malformed token claims");
  }

  return {
    sub,
    email,
    name,
    role: role as UserRole,
  };
}
