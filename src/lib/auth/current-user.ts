import { cookies } from "next/headers";
import { ACCESS_COOKIE } from "@/lib/auth/cookies";
import { AuthError } from "@/lib/auth/errors";
import { verifyAccessToken, type AccessTokenPayload } from "@/lib/auth/tokens";

/** Le e valida o cookie de acesso no servidor (Server Component / Route Handler). */
export async function getCurrentUser(): Promise<AccessTokenPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ACCESS_COOKIE)?.value;
  if (!token) return null;

  try {
    return verifyAccessToken(token);
  } catch {
    return null;
  }
}

export async function requireCurrentUser(): Promise<AccessTokenPayload> {
  const user = await getCurrentUser();
  if (!user) throw new AuthError("Nao autenticado");
  return user;
}
