# ADM3D

Micro SaaS multi-tenant para gestão de fábricas/estúdios de impressão 3D (FDM e Resina):
insumos, catálogo de produtos com SKU automático, motor de precificação, pedidos/estoque e
dashboard financeiro.

Stack: Next.js 16 (App Router) + TypeScript + Tailwind CSS + Prisma 7 (driver adapter
`@prisma/adapter-pg`) + PostgreSQL 16, isolamento multi-tenant via Row-Level Security.

Plano de execução completo e desenho do banco de dados: `plans/adm3d-plan.md` (ou peça para o
Claude reabrir o plano salvo da conversa). Deploy em produção: `DEPLOY.md`.

## Pré-requisitos

- Node.js 20.9+
- Um PostgreSQL 14+ local — via **Docker Desktop** (`docker-compose.yml`, criação dos roles
  automática) **ou** uma instalação nativa já rodando (ver nota abaixo).

## Setup do banco de dados (primeira vez)

```bash
npm install

# 1. Sobe o Postgres local (cria os roles app_user/app_system automaticamente via
#    docker/init/01-roles.sql na primeira inicialização do volume)
npm run db:up

# 2. Cria as tabelas a partir de prisma/schema.prisma
npm run db:migrate

# 3. Habilita Row-Level Security + grants (prisma/sql/001_rls.sql) — precisa rodar
#    DEPOIS do passo 2, pois as tabelas precisam existir
npm run db:rls

# 4. Popula um tenant de demonstração (login: admin@demo.adm3d.com.br / Demo@12345)
npm run db:seed
```

Atalho para 1–4: `npm run db:setup`.

Depois, inspecione visualmente o schema:

```bash
npm run db:studio
```

> **Usando um Postgres nativo em vez do Docker** (ex: BIOS sem virtualização habilitada,
> bloqueando o Docker Desktop): crie o banco `adm3d` e os 3 roles manualmente antes do passo 2
> — replique exatamente `docker/init/01-roles.sql`, mais `CREATE DATABASE adm3d OWNER
> adm3d_owner`. Diferença importante: o `adm3d_owner` também precisa de `CREATEDB`
> (`ALTER ROLE adm3d_owner CREATEDB`) **só para desenvolvimento local** — `prisma migrate dev`
> cria um banco "shadow" temporário para calcular o diff, e isso exige essa permissão. Na
> imagem oficial do Postgres no Docker, `POSTGRES_USER` já sai com essa permissão de graça; num
> Postgres nativo, ninguém concede isso por padrão. Em produção isso não é necessário (ver
> `DEPLOY.md`) — só `migrate dev` usa shadow database, `migrate deploy` não.

## Arquitetura multi-tenant (RLS)

- Toda tabela tenant-scoped tem `company_id`. `prisma/sql/001_rls.sql` habilita
  `ROW LEVEL SECURITY` e cria a policy `tenant_isolation` em cada uma.
- Três roles Postgres, três connection strings (`.env`):
  - `DATABASE_URL` (`adm3d_owner`) — só usado pelo Prisma CLI (`migrate`/`generate`). Dono
    das tabelas, nunca usado pela aplicação em runtime.
  - `APP_DATABASE_URL` (`app_user`) — usado em runtime para praticamente tudo
    (`src/lib/db/tenant-client.ts`). Sem `BYPASSRLS`: toda query passa pela policy.
  - `APP_SYSTEM_DATABASE_URL` (`app_system`) — `BYPASSRLS`, usado só por
    `src/lib/db/system-client.ts` nos dois fluxos que precisam olhar entre tenants antes de
    existir contexto (login por e-mail e criação atômica de company+admin no signup).
- `withTenantContext(companyId, fn)` (`src/lib/db/tenant-client.ts`) abre uma transação e
  seta `app.current_company_id` via `set_config(..., true)` (equivalente a `SET LOCAL`,
  escopado à transação — não vaza entre conexões do pool). Todo acesso a dado de negócio deve
  passar por essa função.

## Autenticação

- `POST /api/auth/register` — cria a empresa (tenant) + usuário ADMIN, já loga.
- `POST /api/auth/login` / `POST /api/auth/logout` / `POST /api/auth/refresh` / `GET /api/auth/me`.
- Cookies HttpOnly: `adm3d_at` (access JWT, 15 min, `path=/`) e `adm3d_rt` (refresh JWT, 30
  dias, `path=/api/auth`, rotacionado a cada refresh). Hash do refresh token fica em
  `sessions.refresh_token_hash` — permite revogar no logout e detectar reuso de token roubado.
- `src/proxy.ts` usa lista de bloqueio: tudo exceto `/`, `/login`, `/register`, `/api/*` e
  estáticos exige cookie de acesso válido (senão redireciona para `/login`). Assim, novas
  seções protegidas (ex: `/materiais`, `/produtos`) não precisam de alteração no proxy. Rotas
  de API se autoprotegem via `requireCurrentUser()`, conforme a própria recomendação do
  Next.js (não depender só do proxy).
- Telas: `/` (landing), `/login`, `/register`. Área logada em `src/app/(app)/` (shell com nav
  em `layout.tsx`): `/dashboard`, `/materiais`, `/categorias`, `/produtos`, `/impressoras`,
  `/clientes`, `/pedidos`, `/financeiro`, `/configuracoes`.

## Insumos (Fase 3)

- `GET/POST /api/materials`, `GET/PATCH/DELETE /api/materials/[id]`,
  `GET/POST /api/materials/[id]/stock-movements`.
- Ao criar um insumo, `current_stock` começa igual a `total_quantity_purchased` e já gera um
  `stock_movement` inicial (`IN`/`PURCHASE`) — o estoque é sempre reconstituível a partir do
  histórico de movimentos.
- Baixa/ajuste (`/materiais/[id]`): `IN`/`OUT` recebem quantidade sempre positiva (a direção
  vem do `type`); `ADJUSTMENT` aceita um delta assinado (positivo ou negativo) para correções.
  O servidor rejeita qualquer movimento que deixaria o estoque negativo.
- Excluir um insumo referenciado em um `bom_item` falha com 409 (constraint `onDelete:
  Restrict` do Prisma, traduzido pelo `errorResponse` em `src/lib/api/errors.ts`).

## Categorias e Produtos (Fase 4)

- `GET/POST /api/product-categories`, `PATCH/DELETE /api/product-categories/[id]` — o prefixo
  (`code_prefix`, 3 letras) é sugerido a partir do nome (`suggestCategoryPrefix` em
  `src/lib/products/sku.ts`) mas fica editável na criação; não é editável depois, pois já
  fica gravado nos SKUs gerados.
- `GET/POST /api/products`, `GET/PATCH/DELETE /api/products/[id]`,
  `PUT /api/products/[id]/bom` (substitui a composição inteira),
  `PUT /api/products/[id]/photos` (substitui a lista de fotos inteira — fotos são URLs, não
  upload de arquivo binário; adicionar upload real de imagem fica para uma fase futura).
- SKU gerado atomicamente: `UPDATE product_categories SET last_sequence = last_sequence + 1
  ... RETURNING` (via `{ increment: 1 }` do Prisma) na mesma transação da criação do produto,
  formatado por `formatSku()` — evita dois produtos concorrentes pegarem o mesmo número.
- **Nota de segurança RLS**: constraints de chave estrangeira do Postgres não passam pelas
  policies de RLS (a checagem roda como dono da tabela). Por isso, sempre que uma rota grava
  uma referência tenant-scoped por id que não é o alvo direto de um `update`/`delete` — como
  `bom_items.material_id` apontando pra outro tenant — é preciso validar explicitamente que o
  id pertence ao tenant atual antes de inserir. Ver `src/lib/db/validate-refs.ts`
  (`assertMaterialsBelongToTenant`, `assertPrinterBelongsToTenant`,
  `assertCustomerBelongsToTenant`, `assertProductsBelongToTenant` — usado também pelos
  pedidos na Fase 6).

## Motor de precificação (Fase 5)

- `GET/POST /api/printers`, `GET/PATCH/DELETE /api/printers/[id]` — custo/hora de
  depreciação/manutenção é sugerido a partir de `valor de aquisição / vida útil estimada`,
  mas fica sempre editável (taxa fixa ajustável, como pede o enunciado). Excluir uma
  impressora referenciada em produtos é seguro: `Product.defaultPrinterId` tem
  `onDelete: SetNull` no schema.
- `GET/PATCH /api/company` — kWh, hora do maker e margem/taxa padrão da empresa.
- `src/lib/pricing/calculate.ts` — `calculateProductCost()`, função pura sem I/O (roda igual
  no server, para o breakdown inicial da página, e no client, para recalcular ao vivo
  enquanto o maker ajusta impressora/margem/taxa antes de salvar):
  ```
  custo_insumos      = Σ (material.purchasePrice / material.totalQuantityPurchased) * bom.quantityUsed
  custo_energia      = printer.powerKw * kwhPrice * (printTimeMinutes / 60)
  custo_depreciacao  = printer.maintenanceCostPerHour * (printTimeMinutes / 60)
  custo_mao_de_obra  = makerHourlyRate * (postProcessingTimeMinutes / 60)
  custo_total        = custo_insumos + custo_energia + custo_depreciacao + custo_mao_de_obra
  preco_minimo       = custo_total * (1 + margem/100) * (1 + taxas/100)
  ```
  Validado contra o exemplo do enunciado (R$70/1000g, 150g usados → ~R$10,50 de custo de
  insumo).
- Margem/taxa por produto (`products.profit_margin_pct`/`tax_pct`) são `null` por padrão,
  significando "usa o padrão da empresa"; o painel de precificação em `/produtos/[id]`
  distingue "sem override" (campo vazio, mostra o padrão como placeholder) de "override
  explícito" (número digitado) — limpar o campo volta a usar o padrão.
- **Bug pego em teste antes de ir pro ar**: `productInputSchema` tinha `.default(0)`/
  `.default(false)` em `postProcessingTimeMinutes`/`trackFinishedStock`/
  `finishedStockQuantity`. Como `productUpdateSchema` é esse mesmo schema com `.partial()`,
  o Zod continuava preenchendo esses defaults mesmo com a chave ausente do payload — ou seja,
  um PATCH só de precificação resetaria esses três campos para 0/false em silêncio. Os
  defaults foram removidos do schema base (o formulário de criação já envia esses campos
  sempre) — ver comentário em `src/lib/validation/products.ts`.

## Pedidos e Estoque (Fase 6)

- `GET/POST /api/customers`, `GET/PATCH/DELETE /api/customers/[id]`.
- `GET/POST /api/orders`, `GET /api/orders/[id]`, `PATCH /api/orders/[id]/status`.
- Criação do pedido: `order_number` sequencial por empresa (mesmo padrão atômico do SKU —
  `Company.lastOrderNumber` incrementado via `{ increment: 1 }`); cada `order_item` grava um
  **snapshot** de `unit_price` (informado no pedido) e `unit_cost` (`calculateProductCost()`
  calculado na hora) — preserva a margem histórica mesmo que o custo dos insumos mude depois.
  Pedido nasce em `QUOTE`, sem mexer em estoque.
- Fluxo de status (`src/lib/orders/status-transitions.ts`):
  `QUOTE → APPROVED → PRINT_QUEUE → POST_PROCESSING → READY → SHIPPED`, com `CANCELLED`
  alcançável de qualquer estado não-terminal. Transição inválida (ex: pular etapa, mexer em
  pedido já `SHIPPED`) retorna 422.
- **Baixa automática na aprovação** (`QUOTE → APPROVED`, `src/lib/orders/apply-status-change.ts`):
  para cada item, se o produto controla estoque de produto acabado e tem quantidade pronta
  suficiente, debita de lá (**pronta entrega**); senão, debita os insumos do BOM multiplicados
  pela quantidade pedida (**sob encomenda**), com `stock_movements` (`OUT`/
  `PRODUCTION_CONSUMPTION`) referenciando o pedido. A decisão fica gravada em
  `order_items.fulfillment_source` (`FINISHED_STOCK` | `MATERIALS`).
- **Estorno no cancelamento**: em vez de recalcular quanto devolver a partir do BOM atual do
  produto (que pode ter mudado desde a aprovação), o estorno lê os `stock_movements` de
  `PRODUCTION_CONSUMPTION` gravados para aquele pedido e devolve exatamente essas quantidades
  — imune a mudanças posteriores no BOM. Estoque de produto acabado é devolvido usando o
  `fulfillment_source` gravado por item.
- **Correção de concorrência retroativa**: a baixa de insumo (aqui e na Fase 3) agora usa
  `adjustMaterialStock()` (`src/lib/materials/adjust-stock.ts`), um `UPDATE ... SET
  current_stock = current_stock + delta WHERE current_stock + delta >= 0` atômico, em vez do
  padrão anterior de ler o estoque, calcular em JS e escrever de volta — que sob concorrência
  (duas aprovações de pedido tocando o mesmo insumo ao mesmo tempo) podia perder uma
  atualização ou deixar o estoque negativo.

## Dashboard Financeiro (Fase 7)

- `GET /financeiro?month=YYYY-MM` (padrão: mês atual, navegação por link ← mês anterior /
  próximo mês →). `GET/POST /api/fixed-expenses?month=YYYY-MM`,
  `DELETE /api/fixed-expenses/[id]`.
- `src/lib/finance/report.ts` — `buildMonthlyReport()` monta tudo num só lugar:
  - **Faturamento vs. custo real**: soma `subtotal`/`unit_cost * quantity` dos itens de
    pedidos que chegaram a `APPROVED` (ou além) **no mês selecionado** — o mês é o da
    transição `QUOTE → APPROVED` em `order_status_history` (mesmo instante em que o estoque é
    debitado), não a data de criação do orçamento. Pedidos cancelados depois de aprovados não
    contam (o estoque já foi estornado).
  - **Margem bruta por produto**: agrupado por `product_id`, `(receita - custo) / receita`.
  - **Custo de reposição de estoque**: soma dos `stock_movements` de
    `PRODUCTION_CONSUMPTION` no mês, precificados ao custo unitário **atual** do insumo
    (`purchase_price / total_quantity_purchased` de hoje, não o valor pago originalmente) —
    responde "quanto custaria repor agora o que foi consumido este mês".
  - **DRE simplificado**: Receita − Custos Variáveis (custo de produção) = Lucro Bruto;
    Lucro Bruto − Impostos estimados (`tax_pct` atual de cada produto, ou padrão da empresa) −
    Custos Fixos (lançados manualmente em `fixed_expenses`, por mês de competência) = Lucro
    Líquido.
- Simplificações assumidas (documentadas no código): impostos usam o `tax_pct` **atual** do
  produto, não o vigente no momento do pedido; custos fixos são lançados manualmente (não há
  integração com nenhum sistema contábil).

## Testes (Fase 8)

```bash
npm test               # unitarios (Vitest) — logica pura, sem banco
npm run test:watch     # idem, em modo watch
npm run test:integration  # precisa de Postgres com migrate+db:rls aplicados (npm run db:setup)
```

- **Unitários** (`src/**/*.test.ts`, colocados junto do código que testam): motor de
  precificação (`calculateProductCost`, validado contra o exemplo do enunciado), geração de
  SKU/prefixo de categoria, transições de status de pedido, validação de CPF/CNPJ, datas do
  relatório financeiro, e uma regressão específica para o bug de `.default()` sobrevivendo a
  `.partial()` encontrado na Fase 5.
- **Integração** (`tests/integration/`), contra Postgres real:
  - `rls-isolation.test.ts` — cria dois tenants dedicados e prova, contra o banco de verdade
    (não simulado), que RLS isola listagem/`findUnique`/`update`/`delete` entre eles, que o
    isolamento é *fail-closed* (sem `withTenantContext`, nenhuma linha é visível — nem erro,
    nem vazamento) e que `assertMaterialsBelongToTenant` rejeita referência cross-tenant.
  - `stock-concurrency.test.ts` — dispara 15 baixas concorrentes de 10 unidades contra um
    estoque de 100 e confirma que exatamente 10 sucedem, 5 são rejeitadas, e o estoque final é
    0 (nunca negativo) — prova real, sob concorrência de verdade, da correção de `adjustMaterialStock`
    (ver seção Pedidos e Estoque abaixo).
  - Cada arquivo cria seus próprios tenants de teste (prefixo `RLS Test`/`Concurrency Test`) e
    apaga tudo num `afterAll` — nunca toca no tenant de demonstração do seed.
- **Achado real rodando os testes de integração** (não apenas escritos, executados de verdade
  contra Postgres): `current_setting('app.current_company_id', true)` nem sempre retorna `NULL`
  quando o contexto não foi setado — numa conexão que já usou essa GUC customizada em alguma
  transação anterior do mesmo pool, ela volta como `''` (string vazia) depois do commit, e
  `''::uuid` lança erro de sintaxe em vez de simplesmente não casar. Não era uma falha de
  isolamento (nenhum dado vazava — a query só falhava), mas era um comportamento mais frágil
  do que o pretendido. Corrigido em `prisma/sql/001_rls.sql` envolvendo o cast em
  `NULLIF(..., '')`, garantindo "0 linhas" de forma previsível nos dois cenários.
- **Achado real de deploy**: `npm install` sozinho **não** gera o Prisma Client (a pasta
  `src/generated/prisma/` é gitignored de propósito) — um checkout limpo quebraria o `next
  build` em qualquer CI/Vercel. Adicionado `"postinstall": "prisma generate"` ao
  `package.json`; testado apagando a pasta gerada e rodando `npm install` puro antes e depois
  do hook existir.

## Rodando a aplicação

```bash
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000). Sem `npm run db:setup` rodado antes, login
e cadastro respondem 500 (sem banco); as páginas públicas e o redirect do `/dashboard`
funcionam normalmente mesmo sem banco.
