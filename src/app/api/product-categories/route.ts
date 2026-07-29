import { NextRequest, NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { withTenantContext } from "@/lib/db/tenant-client";
import { categoryInputSchema } from "@/lib/validation/products";
import { errorResponse } from "@/lib/api/errors";

export async function GET() {
  try {
    const current = await requireCurrentUser();
    const categories = await withTenantContext(current.companyId, (tx) =>
      tx.productCategory.findMany({ orderBy: { name: "asc" } }),
    );
    return NextResponse.json({ categories });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const current = await requireCurrentUser();
    const body = await request.json();
    const input = categoryInputSchema.parse(body);

    const category = await withTenantContext(current.companyId, (tx) =>
      tx.productCategory.create({
        data: {
          companyId: current.companyId,
          name: input.name,
          codePrefix: input.codePrefix,
        },
      }),
    );

    return NextResponse.json({ category }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
