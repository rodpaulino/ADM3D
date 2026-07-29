import "dotenv/config";
import { Prisma, PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

/**
 * Client conectado com o role `app_user` (SEM bypassrls). Toda tabela tenant-scoped tem uma
 * RLS policy comparando `company_id` com `current_setting('app.current_company_id')`
 * (ver prisma/sql/001_rls.sql) — por isso NUNCA use `tenantPrisma` diretamente para ler ou
 * escrever dados de negocio. Sempre passe por `withTenantContext`, que abre uma transacao e
 * seta o contexto antes de qualquer outra query.
 */

const globalForTenantPrisma = globalThis as unknown as {
  tenantPrisma: PrismaClient | undefined;
};

function createTenantPrismaClient() {
  const adapter = new PrismaPg({
    connectionString: process.env.APP_DATABASE_URL,
  });
  return new PrismaClient({ adapter });
}

export const tenantPrisma =
  globalForTenantPrisma.tenantPrisma ?? createTenantPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForTenantPrisma.tenantPrisma = tenantPrisma;
}

export type TenantTx = Prisma.TransactionClient;

/**
 * Abre uma transacao Prisma escopada a UM tenant. `set_config(..., true)` equivale a
 * `SET LOCAL`: o valor fica visivel apenas dentro desta transacao/conexao emprestada do
 * pool, nunca vaza para outras requisicoes. Use `set_config` (nao `SET LOCAL ... = '${x}'`)
 * porque e uma chamada de funcao parametrizada normal — evita concatenar o uuid na string SQL.
 *
 * Toda leitura/escrita de dados de negocio no app deve passar por aqui.
 */
export async function withTenantContext<T>(
  companyId: string,
  fn: (tx: TenantTx) => Promise<T>,
): Promise<T> {
  return tenantPrisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.current_company_id', ${companyId}, true)`;
    return fn(tx);
  });
}
