import { NextRequest, NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { withTenantContext } from "@/lib/db/tenant-client";
import { customerUpdateSchema } from "@/lib/validation/customers";
import { errorResponse } from "@/lib/api/errors";
import { AppError } from "@/lib/api/app-error";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, { params }: RouteParams) {
  try {
    const current = await requireCurrentUser();
    const { id } = await params;

    const customer = await withTenantContext(current.companyId, (tx) =>
      tx.customer.findUnique({ where: { id } }),
    );
    if (!customer) throw new AppError("Cliente nao encontrado", 404);

    return NextResponse.json({ customer });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const current = await requireCurrentUser();
    const { id } = await params;
    const body = await request.json();
    const input = customerUpdateSchema.parse(body);

    const customer = await withTenantContext(current.companyId, (tx) =>
      tx.customer.update({ where: { id }, data: input }),
    );

    return NextResponse.json({ customer });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(_request: NextRequest, { params }: RouteParams) {
  try {
    const current = await requireCurrentUser();
    const { id } = await params;

    await withTenantContext(current.companyId, (tx) => tx.customer.delete({ where: { id } }));

    return NextResponse.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
