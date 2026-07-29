import type { NextResponse } from "next/server";

export const ACCESS_COOKIE = "adm3d_at";
export const REFRESH_COOKIE = "adm3d_rt";

const isProd = process.env.NODE_ENV === "production";

const baseCookieOptions = {
  httpOnly: true,
  secure: isProd,
  sameSite: "lax" as const,
};

export function setAuthCookies(
  response: NextResponse,
  { accessToken, refreshToken }: { accessToken: string; refreshToken: string },
) {
  response.cookies.set(ACCESS_COOKIE, accessToken, {
    ...baseCookieOptions,
    path: "/",
    maxAge: 15 * 60, // 15 minutos, espelha a expiracao do JWT de acesso
  });

  // Escopo restrito: o cookie de refresh so precisa trafegar para os endpoints de auth
  response.cookies.set(REFRESH_COOKIE, refreshToken, {
    ...baseCookieOptions,
    path: "/api/auth",
    maxAge: 30 * 24 * 60 * 60, // 30 dias
  });
}

export function clearAuthCookies(response: NextResponse) {
  response.cookies.set(ACCESS_COOKIE, "", { ...baseCookieOptions, path: "/", maxAge: 0 });
  response.cookies.set(REFRESH_COOKIE, "", {
    ...baseCookieOptions,
    path: "/api/auth",
    maxAge: 0,
  });
}
