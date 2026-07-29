import { NextRequest, NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { withTenantContext } from "@/lib/db/tenant-client";
import { categoryUpdateSchema } from "@/lib/validation/products";
import { errorResponse } from "@/lib/api/errors";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// codePrefix nao e editavel aqui de proposito: ele ja esta gravado nos SKUs gerados
// (ex: DEC-001) — mudar o prefixo depois desincronizaria os codigos existentes.
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const current = await requireCurrentUser();
    const { id } = await params;
    const body = await request.json();
    const input = categoryUpdateSchema.parse(body);

    const category = await withTenantContext(current.companyId, (tx) =>
      tx.productCategory.update({ where: { id }, data: { name: input.name } }),
    );

    return NextResponse.json({ category });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(_request: NextRequest, { params }: RouteParams) {
  try {
    const current = await requireCurrentUser();
    const { id } = await params;

    await withTenantContext(current.companyId, (tx) =>
      tx.productCategory.delete({ where: { id } }),
    );

    return NextResponse.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
