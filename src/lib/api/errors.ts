import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { AuthError } from "@/lib/auth/errors";
import { AppError } from "@/lib/api/app-error";

export function errorResponse(err: unknown): NextResponse {
  if (err instanceof AuthError || err instanceof AppError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }

  if (err instanceof ZodError) {
    return NextResponse.json(
      { error: "Dados invalidos", issues: err.issues },
      { status: 400 },
    );
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      const target = Array.isArray(err.meta?.target) ? err.meta.target.join(", ") : undefined;
      return NextResponse.json(
        {
          error: target
            ? `Ja existe um registro com esse valor (${target})`
            : "Ja existe um registro com esses dados",
        },
        { status: 409 },
      );
    }
    if (err.code === "P2025") {
      return NextResponse.json({ error: "Registro nao encontrado" }, { status: 404 });
    }
    if (err.code === "P2003") {
      return NextResponse.json(
        { error: "Nao e possivel excluir: este registro esta em uso em outro cadastro" },
        { status: 409 },
      );
    }
  }

  console.error(err);
  return NextResponse.json({ error: "Erro interno" }, { status: 500 });
}
