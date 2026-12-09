import { SignJWT } from "jose/jwt/sign";
import { jwtVerify } from "jose/jwt/verify";
import type { SessionPayload, UserRole } from "../types/database.ts";

export const SESSION_COOKIE_NAME = "oni_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 hari

const VALID_ROLES = new Set<UserRole>(["SUPER_ADMIN", "ADMIN", "STAFF"]);

function isPlaceholderSecret(value: string): boolean {
  return /ganti-dengan|placeholder|your-/i.test(value);
}

function resolveJwtSecret(): string | null {
  const preferredCandidates = [
    process.env.JWT_SECRET,
    process.env.SUPABASE_JWT_SECRET,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    process.env.SUPABASE_SECRET_KEY,
  ];

  for (const raw of preferredCandidates) {
    const trimmed = raw?.trim();
    if (trimmed && trimmed.length >= 16 && !isPlaceholderSecret(trimmed)) {
      return trimmed;
    }
  }

  // Fallback for local dev placeholder in .env.local
  const fallback = process.env.JWT_SECRET?.trim();
  if (fallback && fallback.length >= 16) {
    return fallback;
  }

  return null;
}

function getJwtSecretBytes(): Uint8Array {
  const secret = resolveJwtSecret();
  if (!secret) {
    throw new Error(
      "JWT_SECRET belum diatur atau terlalu pendek (minimal 16 karakter)."
    );
  }
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  const secretKey = getJwtSecretBytes();
  return await new SignJWT({
    username: payload.username,
    role: payload.role,
    fullName: payload.fullName,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(secretKey);
}

export async function verifySessionToken(
  token: string | undefined | null
): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const secret = resolveJwtSecret();
    if (!secret) return null;
    const secretKey = new TextEncoder().encode(secret);
    const { payload } = await jwtVerify(token, secretKey, {
      algorithms: ["HS256"],
    });

    const sub = typeof payload.sub === "string" ? payload.sub : "";
    const username = typeof payload.username === "string" ? payload.username : "";
    const fullName = typeof payload.fullName === "string" ? payload.fullName : "";
    const role = typeof payload.role === "string" ? (payload.role as UserRole) : null;

    if (!sub || !username || !role || !VALID_ROLES.has(role)) {
      return null;
    }

    return {
      sub,
      username,
      role,
      fullName,
    };
  } catch {
    return null;
  }
}
