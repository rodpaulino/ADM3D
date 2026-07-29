import { NextRequest, NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { withTenantContext } from "@/lib/db/tenant-client";
import { bomInputSchema } from "@/lib/validation/products";
import { assertMaterialsBelongToTenant } from "@/lib/db/validate-refs";
import { errorResponse } from "@/lib/api/errors";
import { AppError } from "@/lib/api/app-error";

interface RouteParams {
  params: Promise<{ id: string }>;
}

/** Substitui a composicao (BOM) inteira do produto — mais simples e menos propenso a erro
 * do que reconciliar item a item para uma lista curta editada num formulario. */
export async function PUT(request: NextRequest, { params }: RouteParams) {
  try {
    const current = await requireCurrentUser();
    const { id } = await params;
    const body = await request.json();
    const items = bomInputSchema.parse(body);

    const bomItems = await withTenantContext(current.companyId, async (tx) => {
      const product = await tx.product.findUnique({ where: { id } });
      if (!product) throw new AppError("Produto nao encontrado", 404);

      await assertMaterialsBelongToTenant(
        tx,
        items.map((item) => item.materialId),
      );

      await tx.bomItem.deleteMany({ where: { productId: id } });

      if (items.length > 0) {
        await tx.bomItem.createMany({
          data: items.map((item) => ({
            companyId: current.companyId,
            productId: id,
            materialId: item.materialId,
            quantityUsed: String(item.quantityUsed),
          })),
        });
      }

      return tx.bomItem.findMany({
        where: { productId: id },
        include: {
          material: { select: { id: true, manufacturer: true, colorSpec: true, unit: true } },
        },
      });
    });

    return NextResponse.json({ bomItems });
  } catch (err) {
    return errorResponse(err);
  }
}
