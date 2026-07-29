import { NextRequest, NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { withTenantContext } from "@/lib/db/tenant-client";
import { errorResponse } from "@/lib/api/errors";
import { AppError } from "@/lib/api/app-error";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, { params }: RouteParams) {
  try {
    const current = await requireCurrentUser();
    const { id } = await params;

    const order = await withTenantContext(current.companyId, (tx) =>
      tx.order.findUnique({
        where: { id },
        include: {
          customer: true,
          items: { include: { product: { select: { id: true, sku: true, name: true } } } },
          statusEvents: { orderBy: { changedAt: "asc" } },
        },
      }),
    );
    if (!order) throw new AppError("Pedido nao encontrado", 404);

    return NextResponse.json({ order });
  } catch (err) {
    return errorResponse(err);
  }
}
