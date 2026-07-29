import "dotenv/config";
import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

/**
 * Client conectado com o role `app_system` (BYPASSRLS).
 *
 * USO RESTRITO: so deve ser chamado a partir de src/lib/auth/* para os dois fluxos que
 * precisam enxergar dados entre tenants antes de existir contexto de company_id:
 *   1. Login: localizar o usuario pelo e-mail (globalmente unico) para validar a senha.
 *   2. Signup: criar `companies` + `users` (admin) na mesma transacao.
 * Qualquer outra query de dados de negocio DEVE usar src/lib/db/tenant-client.ts.
 */

const globalForSystemPrisma = globalThis as unknown as {
  systemPrisma: PrismaClient | undefined;
};

function createSystemPrismaClient() {
  const adapter = new PrismaPg({
    connectionString: process.env.APP_SYSTEM_DATABASE_URL,
  });
  return new PrismaClient({ adapter });
}

export const systemPrisma =
  globalForSystemPrisma.systemPrisma ?? createSystemPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForSystemPrisma.systemPrisma = systemPrisma;
}
