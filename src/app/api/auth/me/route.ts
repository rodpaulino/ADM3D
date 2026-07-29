import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { withTenantContext } from "@/lib/db/tenant-client";

export async function GET() {
  const current = await getCurrentUser();
  if (!current) {
    return NextResponse.json({ user: null, company: null });
  }

  const { user, company } = await withTenantContext(current.companyId, async (tx) => {
    const [user, company] = await Promise.all([
      tx.user.findUnique({ where: { id: current.sub } }),
      tx.company.findUnique({ where: { id: current.companyId } }),
    ]);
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
