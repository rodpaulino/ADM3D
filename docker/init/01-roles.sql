-- Executado automaticamente pelo entrypoint do container Postgres na primeira subida
-- (docker-entrypoint-initdb.d). Cria os dois roles de aplicacao usados pelo ADM3D:
--
--   adm3d_owner  -> dono das tabelas, usado SOMENTE pelo Prisma Migrate (DATABASE_URL).
--                   Bypassa RLS por ser dono (padrao Postgres). Nunca usado em runtime da app.
--   app_user     -> role de runtime "normal", SEM bypassrls. Toda query tenant-scoped
--                   passa pelas RLS policies (ver prisma/sql/001_rls.sql).
--   app_system   -> role de runtime restrito a 2 fluxos que precisam olhar entre tenants
--                   antes de existir contexto de company_id: login (lookup de e-mail) e
--                   signup (criacao atomica de company + admin). Tem BYPASSRLS.
--                   So deve ser usado por src/lib/db/system-client.ts.
--
-- Trocar as senhas abaixo ao subir em qualquer ambiente que nao seja localhost.

DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'app_user') THEN
    CREATE ROLE app_user LOGIN PASSWORD 'app_user_dev_password' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  END IF;

  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'app_system') THEN
    CREATE ROLE app_system LOGIN PASSWORD 'app_system_dev_password' NOSUPERUSER NOCREATEDB NOCREATEROLE BYPASSRLS;
  END IF;
END
$$;

GRANT CONNECT ON DATABASE adm3d TO app_user, app_system;
