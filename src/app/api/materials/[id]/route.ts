import { NextRequest, NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { withTenantContext } from "@/lib/db/tenant-client";
import { materialUpdateSchema } from "@/lib/validation/materials";
import { errorResponse } from "@/lib/api/errors";
import { AppError } from "@/lib/api/app-error";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, { params }: RouteParams) {
  try {
    const current = await requireCurrentUser();
    const { id } = await params;

    const material = await withTenantContext(current.companyId, (tx) =>
      tx.material.findUnique({ where: { id } }),
    );
    if (!material) throw new AppError("Insumo nao encontrado", 404);

    return NextResponse.json({ material });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const current = await requireCurrentUser();
    const { id } = await params;
    const body = await request.json();
    const input = materialUpdateSchema.parse(body);

    const material = await withTenantContext(current.companyId, (tx) =>
      tx.material.update({
        where: { id },
        data: {
          ...input,
          totalQuantityPurchased:
            input.totalQuantityPurchased !== undefined
              ? String(input.totalQuantityPurchased)
              : undefined,
          purchasePrice:
            input.purchasePrice !== undefined ? String(input.purchasePrice) : undefined,
        },
      }),
    );

    return NextResponse.json({ material });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(_request: NextRequest, { params }: RouteParams) {
  try {
    const current = await requireCurrentUser();
    const { id } = await params;

    await withTenantContext(current.companyId, (tx) => tx.material.delete({ where: { id } }));

    return NextResponse.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
