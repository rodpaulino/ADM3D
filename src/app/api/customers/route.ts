import { NextRequest, NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { withTenantContext } from "@/lib/db/tenant-client";
import { customerInputSchema } from "@/lib/validation/customers";
import { errorResponse } from "@/lib/api/errors";

export async function GET() {
  try {
    const current = await requireCurrentUser();
    const customers = await withTenantContext(current.companyId, (tx) =>
      tx.customer.findMany({ orderBy: { name: "asc" } }),
    );
    return NextResponse.json({ customers });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const current = await requireCurrentUser();
    const body = await request.json();
    const input = customerInputSchema.parse(body);

    const customer = await withTenantContext(current.companyId, (tx) =>
      tx.customer.create({ data: { companyId: current.companyId, ...input } }),
    );

    return NextResponse.json({ customer }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
