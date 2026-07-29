import crypto from "node:crypto";
import jwt from "jsonwebtoken";

export type UserRole = "ADMIN" | "OPERATOR";

export interface AccessTokenPayload {
  sub: string; // user id
  companyId: string;
  role: UserRole;
}

export interface RefreshTokenPayload {
  sub: string; // user id
  companyId: string;
  sid: string; // sessions.id
}

const ACCESS_TOKEN_TTL = "15m";
const REFRESH_TOKEN_TTL = "30d";
export const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function requireSecret(name: "JWT_ACCESS_SECRET" | "JWT_REFRESH_SECRET") {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required env var ${name}`);
  return value;
}

export function signAccessToken(payload: AccessTokenPayload): string {
  return jwt.sign(payload, requireSecret("JWT_ACCESS_SECRET"), {
    expiresIn: ACCESS_TOKEN_TTL,
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  return jwt.verify(token, requireSecret("JWT_ACCESS_SECRET")) as AccessTokenPayload;
}

export function signRefreshToken(payload: RefreshTokenPayload): string {
  return jwt.sign(payload, requireSecret("JWT_REFRESH_SECRET"), {
    expiresIn: REFRESH_TOKEN_TTL,
  });
}

/**
 * Verifica a assinatura/expiracao do refresh JWT. NAO confirma revogacao — isso exige
 * comparar `hashToken(token)` com `sessions.refresh_token_hash` no banco (feito no
 * chamador, dentro do tenant context resolvido a partir de `companyId` aqui no payload).
 */
export function verifyRefreshToken(token: string): RefreshTokenPayload {
  return jwt.verify(token, requireSecret("JWT_REFRESH_SECRET")) as RefreshTokenPayload;
}

/** Refresh token ja e um segredo de alta entropia (JWT assinado) — SHA-256 simples basta
 * para guardar no banco sem armazenar o valor em claro; nao e uma senha de usuario. */
export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}
