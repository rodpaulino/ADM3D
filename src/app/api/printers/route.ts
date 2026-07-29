import { NextRequest, NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { withTenantContext } from "@/lib/db/tenant-client";
import { printerInputSchema } from "@/lib/validation/printers";
import { errorResponse } from "@/lib/api/errors";

export async function GET() {
  try {
    const current = await requireCurrentUser();
    const printers = await withTenantContext(current.companyId, (tx) =>
      tx.printer.findMany({ orderBy: { createdAt: "desc" } }),
    );
    return NextResponse.json({ printers });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const current = await requireCurrentUser();
    const body = await request.json();
    const input = printerInputSchema.parse(body);

    const printer = await withTenantContext(current.companyId, (tx) =>
      tx.printer.create({
        data: {
          companyId: current.companyId,
          name: input.name,
          type: input.type,
          powerKw: String(input.powerKw),
          acquisitionCost:
            input.acquisitionCost !== undefined ? String(input.acquisitionCost) : undefined,
          estimatedLifetimeHours: input.estimatedLifetimeHours,
          maintenanceCostPerHour: String(input.maintenanceCostPerHour),
          isActive: input.isActive,
        },
      }),
    );

    return NextResponse.json({ printer }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
