import { NextRequest, NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { withTenantContext } from "@/lib/db/tenant-client";
import { companySettingsSchema } from "@/lib/validation/company-settings";
import { errorResponse } from "@/lib/api/errors";
import { AppError } from "@/lib/api/app-error";

export async function GET() {
  try {
    const current = await requireCurrentUser();
    const company = await withTenantContext(current.companyId, (tx) =>
      tx.company.findUnique({ where: { id: current.companyId } }),
    );
    if (!company) throw new AppError("Empresa nao encontrada", 404);

    return NextResponse.json({ company });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const current = await requireCurrentUser();
    const body = await request.json();
    const input = companySettingsSchema.parse(body);

    const company = await withTenantContext(current.companyId, (tx) =>
      tx.company.update({
        where: { id: current.companyId },
        data: {
          kwhPrice: String(input.kwhPrice),
          makerHourlyRate: String(input.makerHourlyRate),
          defaultProfitMarginPct: String(input.defaultProfitMarginPct),
          defaultTaxPct: String(input.defaultTaxPct),
        },
      }),
    );

    return NextResponse.json({ company });
  } catch (err) {
    return errorResponse(err);
  }
}
