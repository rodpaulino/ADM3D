-- ADM3D — Row-Level Security multi-tenant
--
-- Rode isso DEPOIS de `prisma migrate dev` (as tabelas precisam existir).
--   npm run db:rls
--
-- Estrategia:
--   * app_user  (role de runtime "normal", sem BYPASSRLS): toda tabela tenant-scoped
--     tem policy `USING (company_id = NULLIF(current_setting('app.current_company_id', true), '')::uuid)`.
--     A app abre uma transacao Prisma e roda
--     `SELECT set_config('app.current_company_id', $1, true)` como primeiro statement
--     (ver src/lib/db/tenant-client.ts). Se o contexto nao for setado, current_setting(...)
--     pode retornar NULL (nunca setado nesta conexao) OU '' (GUC customizada que ja foi
--     setada em alguma transacao anterior NA MESMA conexao do pool e voltou ao "vazio" depois
--     do commit — comportamento observado em teste de integracao, nao documentado de forma
--     obvia pelo Postgres). `''::uuid` sem o NULLIF lanca erro de sintaxe em vez de so nao
--     casar — ainda fail-closed (nenhuma linha vaza), mas como erro 500 feio em vez de uma
--     query vazia. O NULLIF normaliza os dois casos para NULL antes do cast, garantindo
--     "0 linhas" de forma previsivel nos dois cenarios.
--   * app_system (BYPASSRLS): usado somente em src/lib/db/system-client.ts, para os 2
--     fluxos que precisam olhar entre tenants antes de existir contexto (login lookup por
--     e-mail e criacao atomica de company+admin no signup).
--   * companies: nao tem coluna company_id (a propria linha e o tenant); a policy compara
--     `id` diretamente.

-- ---------------------------------------------------------------------------
-- Privilegios de objeto (necessarios mesmo com RLS habilitado)
-- ---------------------------------------------------------------------------

GRANT USAGE ON SCHEMA public TO app_user, app_system;

-- app_system: apenas o minimo para login lookup + signup transacional
GRANT SELECT, INSERT ON companies TO app_system;
GRANT SELECT, INSERT ON users TO app_system;

-- app_user: CRUD normal nas tabelas tenant-scoped (autorizacao fina por role
-- ADMIN/OPERATOR fica na camada de aplicacao, nao no grant do Postgres)
GRANT SELECT, UPDATE ON companies TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON
  users,
  sessions,
  printers,
  materials,
  stock_movements,
  product_categories,
  products,
  product_photos,
  bom_items,
  customers,
  orders,
  order_status_history,
  order_items,
  fixed_expenses
TO app_user;

-- ---------------------------------------------------------------------------
-- companies (a propria linha e o tenant)
-- ---------------------------------------------------------------------------

ALTER TABLE companies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation ON companies;
CREATE POLICY tenant_isolation ON companies
  USING (id = NULLIF(current_setting('app.current_company_id', true), '')::uuid);

-- ---------------------------------------------------------------------------
-- Tabelas tenant-scoped (company_id) — mesma policy padrao para todas
-- ---------------------------------------------------------------------------

DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'users',
    'sessions',
    'printers',
    'materials',
    'stock_movements',
    'product_categories',
    'products',
    'product_photos',
    'bom_items',
    'customers',
    'orders',
    'order_status_history',
    'order_items',
    'fixed_expenses'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', tbl);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I USING (company_id = NULLIF(current_setting(''app.current_company_id'', true), '''')::uuid)',
      tbl
    );
  END LOOP;
END
$$;
