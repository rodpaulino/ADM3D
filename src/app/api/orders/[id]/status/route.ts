import { NextRequest, NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { withTenantContext } from "@/lib/db/tenant-client";
import { orderStatusUpdateSchema } from "@/lib/validation/orders";
import { isTransitionAllowed, type OrderStatusValue } from "@/lib/orders/status-transitions";
import { applyApproval, applyCancellationReversal } from "@/lib/orders/apply-status-change";
import { errorResponse } from "@/lib/api/errors";
import { AppError } from "@/lib/api/app-error";

interface RouteParams {
  params: Promise<{ id: string }>;
}

/** Muda o status do pedido, aplicando os efeitos colaterais de estoque quando pertinente
 * (ver src/lib/orders/apply-status-change.ts e status-transitions.ts). */
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const current = await requireCurrentUser();
    const { id } = await params;
    const body = await request.json();
    const { status: newStatus } = orderStatusUpdateSchema.parse(body);

    const order = await withTenantContext(current.companyId, async (tx) => {
      const existing = await tx.order.findUnique({
        where: { id },
        include: {
          items: {
            include: {
              product: {
                select: {
                  trackFinishedStock: true,
                  finishedStockQuantity: true,
                  bomItems: { select: { materialId: true, quantityUsed: true } },
                },
              },
            },
          },
        },
      });
      if (!existing) throw new AppError("Pedido nao encontrado", 404);

      const fromStatus = existing.status as OrderStatusValue;
      if (!isTransitionAllowed(fromStatus, newStatus)) {
        throw new AppError(`Nao e possivel mudar de ${fromStatus} para ${newStatus}`, 422);
      }

      if (fromStatus === "QUOTE" && newStatus === "APPROVED") {
        await applyApproval(
          tx,
          current.companyId,
          existing.id,
          existing.items.map((item) => ({
            id: item.id,
            productId: item.productId,
            quantity: item.quantity,
            product: item.product,
          })),
          current.sub,
        );
      }

      if (newStatus === "CANCELLED" && fromStatus !== "QUOTE") {
        await applyCancellationReversal(
          tx,
          current.companyId,
          existing.id,
          existing.items.map((item) => ({
            id: item.id,
            productId: item.productId,
            quantity: item.quantity,
            fulfillmentSource: item.fulfillmentSource,
          })),
          current.sub,
        );
      }

      const updated = await tx.order.update({ where: { id }, data: { status: newStatus } });

      await tx.orderStatusHistory.create({
        data: {
          companyId: current.companyId,
          orderId: id,
          fromStatus,
          toStatus: newStatus,
          changedById: current.sub,
        },
      });

      return updated;
    });

    return NextResponse.json({ order });
  } catch (err) {
    return errorResponse(err);
  }
}
