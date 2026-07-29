import { NextRequest, NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { withTenantContext } from "@/lib/db/tenant-client";
import { stockAdjustmentSchema } from "@/lib/validation/materials";
import { adjustMaterialStock } from "@/lib/materials/adjust-stock";
import { errorResponse } from "@/lib/api/errors";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, { params }: RouteParams) {
  try {
    const current = await requireCurrentUser();
    const { id } = await params;

    const movements = await withTenantContext(current.companyId, (tx) =>
      tx.stockMovement.findMany({
        where: { materialId: id },
        orderBy: { createdAt: "desc" },
      }),
    );

    return NextResponse.json({ movements });
  } catch (err) {
    return errorResponse(err);
  }
}

/** Baixa/ajuste manual de estoque — atualiza material.currentStock e registra o movimento. */
export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const current = await requireCurrentUser();
    const { id } = await params;
    const body = await request.json();
    const input = stockAdjustmentSchema.parse(body);

    const delta =
      input.type === "OUT"
        ? -Math.abs(input.quantity)
        : input.type === "IN"
          ? Math.abs(input.quantity)
          : input.quantity;

    const result = await withTenantContext(current.companyId, async (tx) => {
      await adjustMaterialStock(tx, id, delta);

      // Sequencial: uma transacao Prisma compartilha uma unica conexao fisica.
      const updatedMaterial = await tx.material.findUniqueOrThrow({ where: { id } });
      const movement = await tx.stockMovement.create({
        data: {
          companyId: current.companyId,
          materialId: id,
          type: input.type,
          reason: input.reason,
          quantity: String(delta),
          createdById: current.sub,
        },
      });

      return { material: updatedMaterial, movement };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
