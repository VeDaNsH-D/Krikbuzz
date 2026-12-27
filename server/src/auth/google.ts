export interface GoogleProfile {
  sub: string;
  email: string;
  name: string;
  emailVerified: boolean;
}

export type GoogleTokenVerifier = (
  idToken: string,
  expectedClientId: string
) => Promise<GoogleProfile>;

const VALID_ISSUERS = new Set([
  "accounts.google.com",
  "https://accounts.google.com",
]);

export const verifyGoogleIdToken: GoogleTokenVerifier = async (
  idToken: string,
  expectedClientId: string
): Promise<GoogleProfile> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`,
      { signal: controller.signal }
    );

    if (!res.ok) {
      throw new Error("Invalid Google ID token");
    }

    const data = (await res.json()) as Record<string, unknown>;
    const aud = typeof data.aud === "string" ? data.aud : "";
    const iss = typeof data.iss === "string" ? data.iss : "";
    const email = typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
    const sub = typeof data.sub === "string" ? data.sub : "";
    const name =
      typeof data.name === "string" && data.name.trim()
        ? data.name.trim()
        : email.split("@")[0] || "Cricket Fan";
    const emailVerified =
      data.email_verified === true || data.email_verified === "true";

    if (!sub || !email) {
      throw new Error("Google token missing required claims");
    }
    if (!VALID_ISSUERS.has(iss)) {
      throw new Error("Invalid Google token issuer");
    }
    if (aud !== expectedClientId) {
      throw new Error("Google token audience mismatch");
    }
    if (!emailVerified) {
      throw new Error("Google email is not verified");
    }

    return { sub, email, name, emailVerified };
  } finally {
    clearTimeout(timer);
  }
};
