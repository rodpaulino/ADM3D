import { NextRequest, NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { withTenantContext } from "@/lib/db/tenant-client";
import { orderCreateSchema } from "@/lib/validation/orders";
import { assertCustomerBelongsToTenant, assertProductsBelongToTenant } from "@/lib/db/validate-refs";
import { calculateProductCost } from "@/lib/pricing/calculate";
import { errorResponse } from "@/lib/api/errors";
import { AppError } from "@/lib/api/app-error";

export async function GET() {
  try {
    const current = await requireCurrentUser();
    const orders = await withTenantContext(current.companyId, (tx) =>
      tx.order.findMany({
        orderBy: { orderNumber: "desc" },
        include: {
          customer: { select: { name: true } },
          _count: { select: { items: true } },
        },
      }),
    );
    return NextResponse.json({ orders });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const current = await requireCurrentUser();
    const body = await request.json();
    const input = orderCreateSchema.parse(body);

    const order = await withTenantContext(current.companyId, async (tx) => {
      await assertCustomerBelongsToTenant(tx, input.customerId);

      const products = await assertProductsBelongToTenant(
        tx,
        input.items.map((item) => item.productId),
      );
      const productsById = new Map(products.map((product) => [product.id, product]));

      const company = await tx.company.findUniqueOrThrow({ where: { id: current.companyId } });

      // Contador atomico -> order_number sequencial por empresa, mesmo padrao do SKU de produto.
      const updatedCompany = await tx.company.update({
        where: { id: current.companyId },
        data: { lastOrderNumber: { increment: 1 } },
      });

      const newOrder = await tx.order.create({
        data: {
          companyId: current.companyId,
          customerId: input.customerId,
          orderNumber: updatedCompany.lastOrderNumber,
          status: "QUOTE",
          notes: input.notes,
          createdById: current.sub,
        },
      });

      for (const item of input.items) {
        const product = productsById.get(item.productId);
        if (!product) throw new AppError("Produto invalido", 400);

        const breakdown = calculateProductCost({
          bomItems: product.bomItems.map((bomItem) => ({
            quantityUsed: Number(bomItem.quantityUsed),
            material: {
              purchasePrice: Number(bomItem.material.purchasePrice),
              totalQuantityPurchased: Number(bomItem.material.totalQuantityPurchased),
            },
          })),
          printTimeMinutes: product.printTimeMinutes,
          postProcessingTimeMinutes: product.postProcessingTimeMinutes,
          printer: product.defaultPrinter
            ? {
                powerKw: Number(product.defaultPrinter.powerKw),
                maintenanceCostPerHour: Number(product.defaultPrinter.maintenanceCostPerHour),
              }
            : null,
          company: {
            kwhPrice: Number(company.kwhPrice),
            makerHourlyRate: Number(company.makerHourlyRate),
            defaultProfitMarginPct: Number(company.defaultProfitMarginPct),
            defaultTaxPct: Number(company.defaultTaxPct),
          },
          profitMarginPct: product.profitMarginPct !== null ? Number(product.profitMarginPct) : null,
          taxPct: product.taxPct !== null ? Number(product.taxPct) : null,
        });

        await tx.orderItem.create({
          data: {
            companyId: current.companyId,
            orderId: newOrder.id,
            productId: item.productId,
            quantity: item.quantity,
            unitPrice: String(item.unitPrice),
            unitCost: String(breakdown.totalProductionCost),
            subtotal: String(item.unitPrice * item.quantity),
          },
        });
      }

      await tx.orderStatusHistory.create({
        data: {
          companyId: current.companyId,
          orderId: newOrder.id,
          fromStatus: null,
          toStatus: "QUOTE",
          changedById: current.sub,
        },
      });

      return tx.order.findUniqueOrThrow({
        where: { id: newOrder.id },
        include: { items: true, customer: { select: { name: true } } },
      });
    });

    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
