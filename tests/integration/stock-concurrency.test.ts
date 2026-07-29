import "dotenv/config";
import { Client as PgClient } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { systemPrisma } from "../../src/lib/db/system-client";
import { tenantPrisma, withTenantContext } from "../../src/lib/db/tenant-client";
import { adjustMaterialStock } from "../../src/lib/materials/adjust-stock";
import { AppError } from "../../src/lib/api/app-error";

/**
 * Prova, contra Postgres de verdade, que a correcao de concorrencia da Fase 6
 * (adjustMaterialStock — UPDATE atomico com a checagem de saldo no proprio WHERE, ver
 * src/lib/materials/adjust-stock.ts) realmente evita "lost update" e estoque negativo quando
 * varias baixas concorrentes miram o mesmo insumo ao mesmo tempo.
 */

const ownerClient = new PgClient({ connectionString: process.env.DATABASE_URL });
let companyId: string;
let materialId: string;

beforeAll(async () => {
  await ownerClient.connect();

  const company = await systemPrisma.company.create({
    data: {
      tradeName: "Concurrency Test",
      legalName: "Concurrency Test LTDA",
      documentType: "CNPJ",
      documentNumber: `${Date.now()}9`.padStart(14, "0").slice(0, 14),
      email: `concurrency-test-${Date.now()}@example.com`,
      phone: "+55 11 90000-0000",
    },
  });
  companyId = company.id;

  const material = await withTenantContext(companyId, (tx) =>
    tx.material.create({
      data: {
        companyId,
        kind: "OTHER",
        manufacturer: "Concurrency",
        colorSpec: "Insumo concorrencia",
        unit: "UNIT",
        totalQuantityPurchased: "100",
        currentStock: "100",
        purchasePrice: "1.00",
      },
    }),
  );
  materialId = material.id;
});

afterAll(async () => {
  await ownerClient.query("DELETE FROM companies WHERE id = $1", [companyId]);
  await ownerClient.end();
  await systemPrisma.$disconnect();
  await tenantPrisma.$disconnect();
});

describe("adjustMaterialStock sob concorrencia real", () => {
  it("15 baixas concorrentes de 10 contra um estoque de 100 -> exatamente 10 sucedem, 5 sao rejeitadas, estoque final e 0 (nunca negativo)", async () => {
    const attempts = Array.from({ length: 15 }, () =>
      withTenantContext(companyId, (tx) => adjustMaterialStock(tx, materialId, -10)),
    );

    const results = await Promise.allSettled(attempts);

    const succeeded = results.filter((r) => r.status === "fulfilled");
    const failed = results.filter((r) => r.status === "rejected");

    expect(succeeded).toHaveLength(10);
    expect(failed).toHaveLength(5);
    for (const failure of failed) {
      if (failure.status === "rejected") {
        expect(failure.reason).toBeInstanceOf(AppError);
      }
    }

    const material = await withTenantContext(companyId, (tx) =>
      tx.material.findUniqueOrThrow({ where: { id: materialId } }),
    );
    expect(Number(material.currentStock)).toBe(0);
  });
});
