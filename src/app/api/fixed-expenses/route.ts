import { NextRequest, NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { withTenantContext } from "@/lib/db/tenant-client";
import { fixedExpenseInputSchema } from "@/lib/validation/fixed-expenses";
import { monthRange } from "@/lib/finance/report";
import { errorResponse } from "@/lib/api/errors";
import { AppError } from "@/lib/api/app-error";

export async function GET(request: NextRequest) {
  try {
    const current = await requireCurrentUser();
    const month = request.nextUrl.searchParams.get("month");
    if (!month || !/^\d{4}-\d{2}$/.test(month)) {
      throw new AppError("Parametro month invalido (YYYY-MM)", 400);
    }
    const { start } = monthRange(month);

    const fixedExpenses = await withTenantContext(current.companyId, (tx) =>
      tx.fixedExpense.findMany({ where: { month: start }, orderBy: { createdAt: "asc" } }),
    );

    return NextResponse.json({ fixedExpenses });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const current = await requireCurrentUser();
    const body = await request.json();
    const input = fixedExpenseInputSchema.parse(body);
    const { start } = monthRange(input.month);

    const fixedExpense = await withTenantContext(current.companyId, (tx) =>
      tx.fixedExpense.create({
        data: {
          companyId: current.companyId,
          description: input.description,
          amount: String(input.amount),
          month: start,
        },
      }),
    );

    return NextResponse.json({ fixedExpense }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
