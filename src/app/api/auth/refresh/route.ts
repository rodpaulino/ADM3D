import { NextRequest, NextResponse } from "next/server";
import { REFRESH_COOKIE, setAuthCookies, clearAuthCookies } from "@/lib/auth/cookies";
import { rotateSession } from "@/lib/auth/session";
import { AuthError } from "@/lib/auth/errors";
import { errorResponse } from "@/lib/api/errors";

export async function POST(request: NextRequest) {
  try {
    const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
    if (!refreshToken) throw new AuthError("Sessao nao encontrada");

    const tokens = await rotateSession(refreshToken);

    const response = NextResponse.json({ ok: true });
    setAuthCookies(response, tokens);
    return response;
  } catch (err) {
    const response = errorResponse(err);
    clearAuthCookies(response);
    return response;
  }
}
