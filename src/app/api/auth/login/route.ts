import { NextRequest, NextResponse } from "next/server";
import { systemPrisma } from "@/lib/db/system-client";
import { verifyPassword } from "@/lib/auth/passwords";
import { issueSession } from "@/lib/auth/session";
import { setAuthCookies } from "@/lib/auth/cookies";
import { loginSchema } from "@/lib/validation/auth";
import { AuthError } from "@/lib/auth/errors";
import { errorResponse } from "@/lib/api/errors";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password } = loginSchema.parse(body);

    // Lookup entre tenants via app_system — nao ha contexto de company_id antes do login.
    const user = await systemPrisma.user.findUnique({ where: { email } });
    if (!user || !user.isActive) {
      throw new AuthError("E-mail ou senha invalidos");
    }

    const passwordOk = await verifyPassword(password, user.passwordHash);
    if (!passwordOk) {
      throw new AuthError("E-mail ou senha invalidos");
    }

    const tokens = await issueSession({
      userId: user.id,
      companyId: user.companyId,
      role: user.role,
      userAgent: request.headers.get("user-agent"),
    });

    const response = NextResponse.json({
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
    setAuthCookies(response, tokens);
    return response;
  } catch (err) {
    return errorResponse(err);
  }
}
