# ADM3D — Micro SaaS para Gestão de Fábricas/Estúdios de Impressão 3D

## Contexto

Projeto novo. Objetivo: construir do zero um Micro SaaS multi-tenant para makers de impressão
3D (FDM/Resina) gerenciarem insumos, catálogo de produtos com SKU automático, motor de
precificação, pedidos/estoque e dashboard financeiro.

Decisões de stack confirmadas com o usuário:
- **Next.js Full-Stack** (App Router), TypeScript, Tailwind CSS — monólito único (frontend + API Routes/Server Actions).
- **PostgreSQL via Docker local + Prisma ORM** (portável para qualquer Postgres gerenciado depois).
- **Isolamento multi-tenant via Row-Level Security (RLS) no Postgres** — defesa em profundidade, não depende só de disciplina no código da app.
- **Auth custom**: BCrypt para senha, sessão via JWT em cookie HttpOnly + SameSite.

> **Nota de implementação**: o `create-next-app` disponível instalou **Next.js 16** (não 14) e
> o **Prisma 7** (não 5/6). Ambos têm mudanças relevantes em relação ao que é comum encontrar em
> tutoriais/treinamento: Next 16 renomeia `middleware.ts`/`export function middleware` para
> `proxy.ts`/`export function proxy` (edge runtime não é mais suportado nesse arquivo); Prisma 7
> usa o gerador `prisma-client` (não `prisma-client-js`) com **driver adapter obrigatório**
> (`@prisma/adapter-pg` + `pg`) e configuração via `prisma.config.ts` em vez de só `schema.prisma`.
> O schema e o código já seguem essas convenções.
>
> Também simplifiquei o mecanismo de bypass de RLS para login/signup: em vez de funções SQL
> `SECURITY DEFINER`, uso um **role Postgres dedicado `app_system` com `BYPASSRLS`**, acessado
> só por `src/lib/db/system-client.ts`. Mais simples de manter versionado junto do Prisma
> schema, com a mesma superfície de risco (só 2 pontos de entrada no código).

Este documento cobre (1) a estrutura completa do banco de dados/entidades e (2) o plano de
execução em fases para construir o produto.

---

## 1. Estrutura do Banco de Dados (Entidades e Relacionamentos)

### Estratégia de multi-tenancy (RLS)

- Toda tabela tenant-scoped tem uma coluna `company_id UUID NOT NULL` com FK para `companies.id`.
- Cada tabela tenant-scoped tem `ENABLE ROW LEVEL SECURITY` + policy:
  ```sql
  CREATE POLICY tenant_isolation ON <table>
    USING (company_id = current_setting('app.current_company_id', true)::uuid);
  ```
- A aplicação roda com um role Postgres `app_user` **sem BYPASSRLS**. A cada requisição
  autenticada, a API abre uma transação Prisma (`withTenantContext`) e executa
  `SELECT set_config('app.current_company_id', $1, true)` como primeiro statement — equivalente
  a `SET LOCAL`, escopado à transação, evitando vazamento entre conexões do pool.
- **Login/signup** (não há tenant_id ainda): usam o role `app_system` (`BYPASSRLS`), acessado
  só por `src/lib/db/system-client.ts`, para (1) localizar usuário por e-mail entre tenants no
  login e (2) criar `companies` + `users` (admin) atomicamente no signup.

### Entidades principais

Ver `prisma/schema.prisma` (fonte da verdade). Resumo:

- **companies** (tenant raiz — id É o tenant): dados cadastrais (nome fantasia, razão social,
  CPF/CNPJ, e-mail, telefone, endereço) + configurações de precificação (`kwh_price`,
  `maker_hourly_rate`, `default_profit_margin_pct`, `default_tax_pct`) + `last_order_number`
  (contador atômico de pedidos).
- **users**: `company_id`, nome, e-mail (único globalmente), `password_hash`, `role`
  (ADMIN|OPERATOR), `is_active`.
- **sessions**: refresh tokens (hash) para permitir logout/revogação.
- **printers**: potência (kW), custo de aquisição, vida útil estimada, custo de
  manutenção/depreciação por hora.
- **materials** (Insumos): tipo (FDM|RESIN|OTHER), fabricante, cor/especificação, unidade
  (GRAM|ML|UNIT), quantidade total comprada, estoque atual, valor pago, datas de
  fabricação/validade. Custo unitário = `purchase_price / total_quantity_purchased`, calculado
  em runtime (não persistido).
- **stock_movements**: auditoria de entrada/saída/ajuste de insumos, com motivo e referência
  opcional a um pedido.
- **product_categories**: nome, `code_prefix` (3 letras), `last_sequence` (contador para SKU).
- **products**: SKU (`{prefix}-{seq:3}`), tempos de impressão/pós-processamento, impressora
  padrão, estoque de produto acabado, margem/taxa (podem herdar da empresa), preço de tabela.
- **product_photos**, **bom_items** (composição do produto).
- **customers**, **orders** (com `order_number` sequencial por empresa e `status`),
  **order_status_history**, **order_items** (com snapshot de `unit_price`/`unit_cost` e
  `fulfillment_source` — de onde a baixa de estoque saiu, gravado na aprovação).
- **fixed_expenses**: custos fixos lançados manualmente por mês de competência (aluguel,
  assinaturas etc.), usados no DRE simplificado da Fase 7.

### Geração de SKU (atômica)

`UPDATE product_categories SET last_sequence = last_sequence + 1 WHERE id = $1 RETURNING
last_sequence`, dentro da mesma transação, formatando `{code_prefix}-{lpad(seq, 3, '0')}`.

### Motor de precificação (serviço de aplicação, não tabela)

```
custo_insumos         = Σ (material.purchase_price / material.total_quantity_purchased) * bom.quantity_used
custo_energia         = printer.power_kw * kwh_price * (print_time_minutes / 60)
custo_depreciacao     = printer.maintenance_cost_per_hour * (print_time_minutes / 60)
custo_mao_de_obra     = company.maker_hourly_rate * (post_processing_time_minutes / 60)
custo_total_producao  = custo_insumos + custo_energia + custo_depreciacao + custo_mao_de_obra
preco_minimo_sugerido = custo_total_producao * (1 + margem_pct/100) * (1 + taxas_pct/100)
```

---

## 2. Plano de Execução (Fases)

- [x] **Fase 0 — Scaffolding**: Next.js (TS, App Router) + Tailwind + Prisma + `docker-compose.yml` (Postgres 16).
- [x] **Fase 1 — Schema & RLS**: `prisma/schema.prisma`, `prisma/sql/001_rls.sql`, `docker/init/01-roles.sql`, `prisma/seed.ts`.
- [x] **Fase 2 — Auth & Cadastro de Empresa**: `POST /api/auth/{register,login,logout,refresh}`, `GET /api/auth/me`, `src/proxy.ts` validando JWT, telas `/`, `/login`, `/register`, `/dashboard`.
- [x] **Fase 3 — CRUD de Insumos**: `GET/POST /api/materials`, `GET/PATCH/DELETE /api/materials/[id]`, `GET/POST /api/materials/[id]/stock-movements`; telas `/materiais`, `/materiais/novo`, `/materiais/[id]` sob o shell `src/app/(app)/layout.tsx`; `src/proxy.ts` mudou de allowlist (`/dashboard/:path*`) para blocklist (tudo exceto `/`, `/login`, `/register`, `/api`, estáticos) — novas seções ficam protegidas por padrão.
- [x] **Fase 4 — Categorias e Produtos**: CRUD de `product_categories` (prefixo sugerido a partir do nome, editável) + `products` com SKU automático (`lastSequence` incrementado atomicamente), fotos como URLs (`PUT /api/products/[id]/photos`) e editor de BOM (`PUT /api/products/[id]/bom`); telas `/categorias`, `/produtos`, `/produtos/novo`, `/produtos/[id]`.
- [x] **Fase 5 — Motor de Precificação (UI)**: CRUD de impressoras (`/impressoras`, custo/hora sugerido a partir de aquisição/vida útil), `/configuracoes` (kWh, hora do maker, margem/taxa padrão), função pura `calculateProductCost` (`src/lib/pricing/calculate.ts`, validada contra o exemplo do enunciado), painel de precificação no `/produtos/[id]` com breakdown ao vivo, preço mínimo sugerido e preço de tabela.
- [x] **Fase 6 — Pedidos e Estoque**: CRUD de `customers` (`/clientes`); pedidos (`/pedidos`, `/pedidos/novo`, `/pedidos/[id]`) com snapshot de `unitPrice`/`unitCost` (via `calculateProductCost`) na criação; fluxo de status `QUOTE → APPROVED → PRINT_QUEUE → POST_PROCESSING → READY → SHIPPED` + `CANCELLED` a partir de qualquer estado não-terminal (`src/lib/orders/status-transitions.ts`); baixa automática na aprovação — pronta-entrega debita `finished_stock_quantity`, sob-encomenda debita o BOM (`src/lib/orders/apply-status-change.ts`), com estorno exato no cancelamento a partir dos `stock_movements` gravados (não recalculado do BOM atual). Também corrigi uma corrida de concorrência na Fase 3 (`adjustMaterialStock`, update atômico em vez de ler-calcular-escrever).
- [x] **Fase 7 — Dashboard Financeiro** (`/financeiro`, navegável por mês): `buildMonthlyReport()` (`src/lib/finance/report.ts`) — faturamento vs. custo real (pedidos aprovados no mês, pela data do evento `QUOTE→APPROVED` em `order_status_history`), margem bruta/líquida por produto, custo de reposição de estoque (insumos consumidos em produção no mês, ao custo unitário *atual*), DRE simplificado (Receita, Custos Variáveis, Impostos estimados, Custos Fixos, Lucro Líquido). Custos fixos são lançados manualmente por mês (`fixed_expenses`, novo model).
- [x] **Fase 8 — Polimento**: Vitest configurado (`npm test` unitário, `npm run test:integration` contra Postgres real). 37 testes unitários (precificação, SKU, transições de pedido, CPF/CNPJ, datas do financeiro, regressão do bug de `.default()`/`.partial()`). 9 testes de integração contra o banco real: isolamento de RLS entre tenants (inclusive fail-closed sem `withTenantContext`) e concorrência real em `adjustMaterialStock` (15 baixas simultâneas, 10 sucedem/5 rejeitadas, estoque final exato). Dois achados reais corrigidos rodando os testes de verdade: policy de RLS lançava erro de sintaxe em vez de "0 linhas" quando a GUC customizada voltava como `''` em vez de `NULL` numa conexão reciclada do pool (`NULLIF` no cast); `npm install` sozinho não gerava o Prisma Client, quebrando qualquer build limpo (`postinstall: prisma generate`). `DEPLOY.md` documenta provisionamento de banco de produção, variáveis de ambiente e checklist de deploy.

---

## Verificação da Fase 1 (schema)

```bash
npm run db:up       # sobe Postgres local (cria roles app_user/app_system)
npm run db:migrate   # cria as tabelas a partir do schema.prisma
npm run db:rls        # habilita RLS + policies + grants (prisma/sql/001_rls.sql)
npm run db:seed        # popula tenant demo
npm run db:studio       # inspeciona visualmente
```

Teste manual de isolamento (via `psql` com o role `app_user`): setar
`app.current_company_id` de um tenant e confirmar que queries em `materials`/`products` de
outro tenant retornam vazio.

Próximo passo: Fase 2 (Auth & Cadastro de Empresa).
