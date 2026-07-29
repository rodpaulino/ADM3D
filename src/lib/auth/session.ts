import { randomUUID } from "node:crypto";
import { withTenantContext } from "@/lib/db/tenant-client";
import { AuthError } from "@/lib/auth/errors";
import {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  REFRESH_TOKEN_TTL_MS,
  type RefreshTokenPayload,
  type UserRole,
} from "@/lib/auth/tokens";

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

interface IssueSessionInput {
  userId: string;
  companyId: string;
  role: UserRole;
  userAgent?: string | null;
}

/** Login/signup bem-sucedidos: cria a linha em `sessions` e emite o par de tokens. */
export async function issueSession({
  userId,
  companyId,
  role,
  userAgent,
}: IssueSessionInput): Promise<AuthTokens> {
  const sessionId = randomUUID();
  const refreshToken = signRefreshToken({ sub: userId, companyId, sid: sessionId });
  const accessToken = signAccessToken({ sub: userId, companyId, role });

  await withTenantContext(companyId, (tx) =>
    tx.session.create({
      data: {
        id: sessionId,
        companyId,
        userId,
        refreshTokenHash: hashToken(refreshToken),
        userAgent: userAgent ?? undefined,
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
      },
    }),
  );

  return { accessToken, refreshToken };
}

/**
 * Troca um refresh token valido por um novo par access+refresh (rotacao). Se o token
 * apresentado nao bater com o hash salvo (reuso de um token ja rotacionado — sinal de
 * roubo), a sessao e revogada imediatamente por seguranca.
 */
export async function rotateSession(refreshToken: string): Promise<AuthTokens> {
  let payload: RefreshTokenPayload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw new AuthError("Refresh token invalido ou expirado");
  }

  const { sub: userId, companyId, sid } = payload;

  return withTenantContext(companyId, async (tx) => {
    const session = await tx.session.findUnique({ where: { id: sid } });

    if (!session || session.userId !== userId) {
      throw new AuthError("Sessao invalida");
    }
    if (session.revokedAt) {
      throw new AuthError("Sessao revogada");
    }
    if (session.expiresAt.getTime() < Date.now()) {
      throw new AuthError("Sessao expirada");
    }
    if (session.refreshTokenHash !== hashToken(refreshToken)) {
      await tx.session.update({ where: { id: sid }, data: { revokedAt: new Date() } });
      throw new AuthError("Refresh token ja utilizado — sessao revogada");
    }

    const user = await tx.user.findUnique({ where: { id: userId } });
    if (!user || !user.isActive) {
      throw new AuthError("Usuario inativo");
    }

    const newRefreshToken = signRefreshToken({ sub: userId, companyId, sid });
    const newAccessToken = signAccessToken({ sub: userId, companyId, role: user.role });

    await tx.session.update({
      where: { id: sid },
      data: {
        refreshTokenHash: hashToken(newRefreshToken),
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
      },
    });

    return { accessToken: newAccessToken, refreshToken: newRefreshToken };
  });
}

/** Logout: marca a sessao como revogada. Silenciosa se o token ja for invalido/expirado. */
export async function revokeSession(refreshToken: string): Promise<void> {
  let payload: RefreshTokenPayload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    return;
  }

  const { companyId, sid } = payload;

  await withTenantContext(companyId, async (tx) => {
    await tx.session
      .update({ where: { id: sid }, data: { revokedAt: new Date() } })
      .catch(() => undefined);
  });
}
