import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { ACCESS_COOKIE } from "@/lib/auth/cookies";
import { verifyAccessToken } from "@/lib/auth/tokens";

/** Paginas publicas — tudo que nao estiver aqui exige sessao valida. */
const PUBLIC_PATHS = new Set(["/", "/login", "/register"]);

/**
 * Protege paginas de app (nao API routes — cada Route Handler valida a propria sessao via
 * requireCurrentUser(), como a documentacao do Next recomenda: nao confiar so no proxy).
 * So verifica o JWT de acesso (rapido, sem tocar o banco); se estiver expirado, a pagina
 * protegida decide chamar /api/auth/refresh no client antes de redirecionar para /login.
 *
 * Lista de bloqueio (nao allowlist de rotas protegidas): assim, novas secoes (/materiais,
 * /produtos, /pedidos...) ficam protegidas por padrao sem precisar editar este arquivo a
 * cada fase.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (PUBLIC_PATHS.has(pathname)) {
    return NextResponse.next();
  }

  const token = request.cookies.get(ACCESS_COOKIE)?.value;

  if (token) {
    try {
      verifyAccessToken(token);
      return NextResponse.next();
    } catch {
      // token ausente/invalido/expirado -> cai no redirect abaixo
    }
  }

  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("from", pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
