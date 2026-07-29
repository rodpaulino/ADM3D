import "dotenv/config";
import { Client as PgClient } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { systemPrisma } from "../../src/lib/db/system-client";
import { tenantPrisma, withTenantContext } from "../../src/lib/db/tenant-client";
import { AppError } from "../../src/lib/api/app-error";
import { assertMaterialsBelongToTenant } from "../../src/lib/db/validate-refs";

/**
 * app_system (usado por systemPrisma) so tem SELECT+INSERT em companies (ver
 * prisma/sql/001_rls.sql) — de proposito, nao e um role administrativo. Apagar os tenants de
 * teste no cleanup precisa do role dono (DATABASE_URL, usado normalmente so pelo Prisma CLI).
 */
const ownerClient = new PgClient({ connectionString: process.env.DATABASE_URL });

/**
 * Testes de integracao contra um Postgres REAL, ja com `npm run db:rls` aplicado (RLS
 * habilitada + policies criadas — ver prisma/sql/001_rls.sql). Rodam com `npm run
 * test:integration`; precisam de `npm run db:setup` (ou pelo menos migrate + db:rls) feito
 * antes, ao contrario dos testes unitarios em src/**\/*.test.ts, que nao tocam banco.
 *
 * Cria dois tenants dedicados (prefixo "RLS Test") e apaga os dois no final — nunca toca no
 * tenant de demonstracao do seed.
 */

interface TestTenant {
  companyId: string;
  materialId: string;
}

let tenantA: TestTenant;
let tenantB: TestTenant;

async function createTestTenant(label: string): Promise<TestTenant> {
  const company = await systemPrisma.company.create({
    data: {
      tradeName: `RLS Test ${label}`,
      legalName: `RLS Test ${label} LTDA`,
      documentType: "CNPJ",
      documentNumber: `${Date.now()}${Math.floor(Math.random() * 1000)}`.padStart(14, "0").slice(0, 14),
      email: `rls-test-${label.toLowerCase()}-${Date.now()}@example.com`,
      phone: "+55 11 90000-0000",
    },
  });

  const material = await withTenantContext(company.id, (tx) =>
    tx.material.create({
      data: {
        companyId: company.id,
        kind: "OTHER",
        manufacturer: `Fabricante ${label}`,
        colorSpec: `Insumo ${label}`,
        unit: "UNIT",
        totalQuantityPurchased: "10",
        currentStock: "10",
        purchasePrice: "10.00",
      },
    }),
  );

  return { companyId: company.id, materialId: material.id };
}

beforeAll(async () => {
  await ownerClient.connect();
  tenantA = await createTestTenant("A");
  tenantB = await createTestTenant("B");
});

afterAll(async () => {
  // onDelete: Cascade em quase todas as tabelas filhas de Company (ver prisma/schema.prisma)
  // — apagar a company basta para limpar tudo que os testes criaram. Usa ownerClient (nao
  // systemPrisma): app_system nao tem DELETE em companies, isso falharia silenciosamente.
  await ownerClient.query("DELETE FROM companies WHERE id = $1", [tenantA.companyId]);
  await ownerClient.query("DELETE FROM companies WHERE id = $1", [tenantB.companyId]);
  await ownerClient.end();
  await systemPrisma.$disconnect();
  await tenantPrisma.$disconnect();
});

describe("RLS: isolamento entre tenants (app_user, tabela materials)", () => {
  it("cada tenant so enxerga seus proprios insumos numa listagem", async () => {
    const materialsA = await withTenantContext(tenantA.companyId, (tx) => tx.material.findMany());
    const materialsB = await withTenantContext(tenantB.companyId, (tx) => tx.material.findMany());

    expect(materialsA.map((m) => m.id)).toContain(tenantA.materialId);
    expect(materialsA.map((m) => m.id)).not.toContain(tenantB.materialId);

    expect(materialsB.map((m) => m.id)).toContain(tenantB.materialId);
    expect(materialsB.map((m) => m.id)).not.toContain(tenantA.materialId);
  });

  it("buscar por id de outro tenant retorna null, mesmo com o id correto", async () => {
    const found = await withTenantContext(tenantA.companyId, (tx) =>
      tx.material.findUnique({ where: { id: tenantB.materialId } }),
    );
    expect(found).toBeNull();
  });

  it("tentar atualizar um registro de outro tenant nao afeta nenhuma linha", async () => {
    const result = await withTenantContext(tenantA.companyId, (tx) =>
      tx.material.updateMany({
        where: { id: tenantB.materialId },
        data: { manufacturer: "Deveria falhar" },
      }),
    );
    expect(result.count).toBe(0);

    const stillIntact = await withTenantContext(tenantB.companyId, (tx) =>
      tx.material.findUniqueOrThrow({ where: { id: tenantB.materialId } }),
    );
    expect(stillIntact.manufacturer).toBe("Fabricante B");
  });

  it("tentar deletar (via update-target .delete) um registro de outro tenant lanca P2025 (nao encontrado)", async () => {
    await expect(
      withTenantContext(tenantA.companyId, (tx) =>
        tx.material.delete({ where: { id: tenantB.materialId } }),
      ),
    ).rejects.toMatchObject({ code: "P2025" });

    // confirma que so "nao encontrou" -- nao apagou de verdade
    const stillThere = await withTenantContext(tenantB.companyId, (tx) =>
      tx.material.findUnique({ where: { id: tenantB.materialId } }),
    );
    expect(stillThere).not.toBeNull();
  });

  it("companies: contexto de um tenant so enxerga a propria linha, nunca a de outro", async () => {
    const ownRow = await withTenantContext(tenantA.companyId, (tx) =>
      tx.company.findUnique({ where: { id: tenantA.companyId } }),
    );
    const otherRow = await withTenantContext(tenantA.companyId, (tx) =>
      tx.company.findUnique({ where: { id: tenantB.companyId } }),
    );

    expect(ownRow).not.toBeNull();
    expect(otherRow).toBeNull();
  });

  it("fail-closed: sem contexto de tenant (sem set_config), nenhuma linha e visivel", async () => {
    // Uso tenantPrisma DIRETO, sem passar por withTenantContext -- nenhum
    // set_config('app.current_company_id', ...) roda, entao a policy compara company_id com
    // NULL, que nunca da match (logica de 3 valores do SQL). Prova isolamento no nivel do
    // banco, independente de qualquer disciplina no codigo da aplicacao.
    const rows = await tenantPrisma.material.findMany({
      where: { id: { in: [tenantA.materialId, tenantB.materialId] } },
    });
    expect(rows).toHaveLength(0);
  });
});

describe("Defesa contra FK que ignora RLS (assertMaterialsBelongToTenant)", () => {
  it("rejeita referenciar um material de outro tenant", async () => {
    await withTenantContext(tenantA.companyId, async (tx) => {
      await expect(assertMaterialsBelongToTenant(tx, [tenantB.materialId])).rejects.toThrow(
        AppError,
      );
    });
  });

  it("aceita referenciar um material do proprio tenant", async () => {
    await withTenantContext(tenantA.companyId, async (tx) => {
      await expect(
        assertMaterialsBelongToTenant(tx, [tenantA.materialId]),
      ).resolves.toBeUndefined();
    });
  });
});
