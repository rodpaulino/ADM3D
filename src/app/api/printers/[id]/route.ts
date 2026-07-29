import { NextRequest, NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { withTenantContext } from "@/lib/db/tenant-client";
import { printerUpdateSchema } from "@/lib/validation/printers";
import { errorResponse } from "@/lib/api/errors";
import { AppError } from "@/lib/api/app-error";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, { params }: RouteParams) {
  try {
    const current = await requireCurrentUser();
    const { id } = await params;

    const printer = await withTenantContext(current.companyId, (tx) =>
      tx.printer.findUnique({ where: { id } }),
    );
    if (!printer) throw new AppError("Impressora nao encontrada", 404);

    return NextResponse.json({ printer });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const current = await requireCurrentUser();
    const { id } = await params;
    const body = await request.json();
    const input = printerUpdateSchema.parse(body);

    const printer = await withTenantContext(current.companyId, (tx) =>
      tx.printer.update({
        where: { id },
        data: {
          ...input,
          powerKw: input.powerKw !== undefined ? String(input.powerKw) : undefined,
          acquisitionCost:
            input.acquisitionCost !== undefined ? String(input.acquisitionCost) : undefined,
          maintenanceCostPerHour:
            input.maintenanceCostPerHour !== undefined
              ? String(input.maintenanceCostPerHour)
              : undefined,
        },
      }),
    );

    return NextResponse.json({ printer });
  } catch (err) {
    return errorResponse(err);
  }
}

// Deletar uma impressora referenciada em produtos e seguro: Product.defaultPrinterId tem
// onDelete: SetNull no schema, entao os produtos so perdem a impressora padrao selecionada.
export async function DELETE(_request: NextRequest, { params }: RouteParams) {
  try {
    const current = await requireCurrentUser();
    const { id } = await params;

    await withTenantContext(current.companyId, (tx) => tx.printer.delete({ where: { id } }));

    return NextResponse.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
