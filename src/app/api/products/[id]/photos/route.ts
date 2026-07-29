import { NextRequest, NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { withTenantContext } from "@/lib/db/tenant-client";
import { photoUrlsInputSchema } from "@/lib/validation/products";
import { errorResponse } from "@/lib/api/errors";
import { AppError } from "@/lib/api/app-error";

interface RouteParams {
  params: Promise<{ id: string }>;
}

/** Substitui a lista de fotos (URLs) do produto inteira. */
export async function PUT(request: NextRequest, { params }: RouteParams) {
  try {
    const current = await requireCurrentUser();
    const { id } = await params;
    const body = await request.json();
    const urls = photoUrlsInputSchema.parse(body);

    const photos = await withTenantContext(current.companyId, async (tx) => {
      const product = await tx.product.findUnique({ where: { id } });
      if (!product) throw new AppError("Produto nao encontrado", 404);

      await tx.productPhoto.deleteMany({ where: { productId: id } });

      if (urls.length > 0) {
        await tx.productPhoto.createMany({
          data: urls.map((url, index) => ({
            companyId: current.companyId,
            productId: id,
            url,
            sortOrder: index,
          })),
        });
      }

      return tx.productPhoto.findMany({ where: { productId: id }, orderBy: { sortOrder: "asc" } });
    });

    return NextResponse.json({ photos });
  } catch (err) {
    return errorResponse(err);
  }
}
