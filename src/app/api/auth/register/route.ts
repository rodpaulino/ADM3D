import { NextRequest, NextResponse } from "next/server";
import { systemPrisma } from "@/lib/db/system-client";
import { hashPassword } from "@/lib/auth/passwords";
import { issueSession } from "@/lib/auth/session";
import { setAuthCookies } from "@/lib/auth/cookies";
import { registerSchema } from "@/lib/validation/auth";
import { errorResponse } from "@/lib/api/errors";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { company: companyInput, admin: adminInput } = registerSchema.parse(body);

    const passwordHash = await hashPassword(adminInput.password);

    const { company, user } = await systemPrisma.$transaction(async (tx) => {
      const company = await tx.company.create({ data: companyInput });
      const user = await tx.user.create({
        data: {
          companyId: company.id,
          name: adminInput.name,
          email: adminInput.email,
          passwordHash,
          role: "ADMIN",
        },
      });
      return { company, user };
    });

    const tokens = await issueSession({
      userId: user.id,
      companyId: company.id,
      role: user.role,
      userAgent: request.headers.get("user-agent"),
    });

    const response = NextResponse.json(
      {
        company: { id: company.id, tradeName: company.tradeName },
        user: { id: user.id, name: user.name, email: user.email, role: user.role },
      },
      { status: 201 },
    );
    setAuthCookies(response, tokens);
    return response;
  } catch (err) {
    return errorResponse(err);
  }
}
