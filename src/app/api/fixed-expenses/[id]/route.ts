import { NextRequest, NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { withTenantContext } from "@/lib/db/tenant-client";
import { errorResponse } from "@/lib/api/errors";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function DELETE(_request: NextRequest, { params }: RouteParams) {
  try {
    const current = await requireCurrentUser();
    const { id } = await params;

    await withTenantContext(current.companyId, (tx) =>
      tx.fixedExpense.delete({ where: { id } }),
    );

    return NextResponse.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
