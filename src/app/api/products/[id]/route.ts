import { NextRequest, NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { withTenantContext } from "@/lib/db/tenant-client";
import { productUpdateSchema } from "@/lib/validation/products";
import { assertPrinterBelongsToTenant } from "@/lib/db/validate-refs";
import { errorResponse } from "@/lib/api/errors";
import { AppError } from "@/lib/api/app-error";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, { params }: RouteParams) {
  try {
    const current = await requireCurrentUser();
    const { id } = await params;

    const product = await withTenantContext(current.companyId, (tx) =>
      tx.product.findUnique({
        where: { id },
        include: {
          category: { select: { id: true, name: true, codePrefix: true } },
          photos: { orderBy: { sortOrder: "asc" } },
          bomItems: {
            include: {
              material: {
                select: { id: true, manufacturer: true, colorSpec: true, unit: true },
              },
            },
          },
        },
      }),
    );
    if (!product) throw new AppError("Produto nao encontrado", 404);

    return NextResponse.json({ product });
  } catch (err) {
    return errorResponse(err);
  }
}

function toDecimalOrNull(value: number | null | undefined): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  return String(value);
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const current = await requireCurrentUser();
    const { id } = await params;
    const body = await request.json();
    const input = productUpdateSchema.parse(body);

    const product = await withTenantContext(current.companyId, async (tx) => {
      if (input.defaultPrinterId) {
        await assertPrinterBelongsToTenant(tx, input.defaultPrinterId);
      }

      return tx.product.update({
        where: { id },
        data: {
          ...input,
          finishedStockQuantity:
            input.finishedStockQuantity !== undefined
              ? String(input.finishedStockQuantity)
              : undefined,
          profitMarginPct: toDecimalOrNull(input.profitMarginPct),
          taxPct: toDecimalOrNull(input.taxPct),
          listPrice: toDecimalOrNull(input.listPrice),
        },
      });
    });

    return NextResponse.json({ product });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(_request: NextRequest, { params }: RouteParams) {
  try {
    const current = await requireCurrentUser();
    const { id } = await params;

    await withTenantContext(current.companyId, (tx) => tx.product.delete({ where: { id } }));

    return NextResponse.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
