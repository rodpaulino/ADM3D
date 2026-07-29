import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { withTenantContext } from "@/lib/db/tenant-client";

export async function GET() {
  const current = await getCurrentUser();
  if (!current) {
    return NextResponse.json({ user: null, company: null });
  }

  const { user, company } = await withTenantContext(current.companyId, async (tx) => {
    // Sequencial: uma transacao Prisma compartilha uma unica conexao fisica.
    const user = await tx.user.findUnique({ where: { id: current.sub } });
    const company = await tx.company.findUnique({ where: { id: current.companyId } });
    return { user, company };
  });

  if (!user || !company) {
    return NextResponse.json({ user: null, company: null });
  }

  return NextResponse.json({
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
    company: { id: company.id, tradeName: company.tradeName },
  });
}
