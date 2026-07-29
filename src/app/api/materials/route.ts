import { NextRequest, NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { withTenantContext } from "@/lib/db/tenant-client";
import { materialInputSchema } from "@/lib/validation/materials";
import { errorResponse } from "@/lib/api/errors";

export async function GET() {
  try {
    const current = await requireCurrentUser();
    const materials = await withTenantContext(current.companyId, (tx) =>
      tx.material.findMany({ orderBy: { createdAt: "desc" } }),
    );
    return NextResponse.json({ materials });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const current = await requireCurrentUser();
    const body = await request.json();
    const input = materialInputSchema.parse(body);

    const material = await withTenantContext(current.companyId, async (tx) => {
      const material = await tx.material.create({
        data: {
          companyId: current.companyId,
          kind: input.kind,
          manufacturer: input.manufacturer,
          colorSpec: input.colorSpec,
          unit: input.unit,
          totalQuantityPurchased: String(input.totalQuantityPurchased),
          // Estoque atual comeca igual ao total comprado; so muda via stock-movements dai em diante.
          currentStock: String(input.totalQuantityPurchased),
          purchasePrice: String(input.purchasePrice),
          manufactureDate: input.manufactureDate,
          expiryDate: input.expiryDate,
        },
      });

      await tx.stockMovement.create({
        data: {
          companyId: current.companyId,
          materialId: material.id,
          type: "IN",
          reason: "PURCHASE",
          quantity: String(input.totalQuantityPurchased),
          createdById: current.sub,
        },
      });

      return material;
    });

    return NextResponse.json({ material }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
