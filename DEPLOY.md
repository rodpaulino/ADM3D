# Deploy — ADM3D

Guia para colocar o ADM3D em produção. Presume que você já tem o app rodando localmente
(`npm run db:setup && npm run dev`) e quer publicar numa URL real.

## Stack recomendada

- **App**: [Vercel](https://vercel.com) — suporte nativo a Next.js 16, incluindo o `proxy.ts`
  (roda em runtime Node.js, exigido pelo projeto — ver `src/proxy.ts`).
- **Postgres**: qualquer Postgres gerenciado (Neon, Supabase, Railway, RDS, etc.). O schema não
  usa nenhuma extensão além do que já vem no Postgres 14+ (`gen_random_uuid()` é nativo desde a
  v13).

Nada no código está preso à Vercel especificamente — qualquer host Node.js que suporte o
runtime do Next 16 funciona.

## 1. Variáveis de ambiente

O app usa **três connection strings diferentes** para o mesmo banco (ver
`README.md#arquitetura-multi-tenant-rls` para o porquê). Em produção, cada uma precisa de um
role com senha própria, forte e única — **nunca reutilize as senhas de `.env.example`**, que
são só para localhost.

| Variável | Role | Uso |
|---|---|---|
| `DATABASE_URL` | `adm3d_owner` | Só migrations (`prisma migrate deploy`, `prisma db execute`). Nunca usado pela app em runtime. |
| `APP_DATABASE_URL` | `app_user` | Runtime normal (RLS enforced). Tráfego alto. |
| `APP_SYSTEM_DATABASE_URL` | `app_system` | Só login/signup (`BYPASSRLS`). Tráfego baixo. |
| `JWT_ACCESS_SECRET` | — | Gere com `openssl rand -base64 32`. |
| `JWT_REFRESH_SECRET` | — | Gere com `openssl rand -base64 32` (**diferente** do access secret). |

Se o provedor de Postgres oferecer uma **connection string com pooling** (PgBouncer, Neon
pooled endpoint, Supabase pooler, etc.), use-a em `APP_DATABASE_URL` e
`APP_SYSTEM_DATABASE_URL` — essas duas recebem uma conexão por requisição em ambiente
serverless (Vercel), e sem pooler é fácil estourar o limite de conexões do Postgres. `DATABASE_URL`
(só migrations, roda uma vez por deploy) pode usar a conexão direta.

## 2. Provisionar o banco de produção

Com um Postgres novo e vazio já criado no provedor escolhido:

```bash
# 1. Crie o role dono das tabelas (adm3d_owner) — diferente do setup local, NÃO precisa de
#    CREATEDB aqui: isso só e necessario para o shadow database do `migrate dev`
#    (desenvolvimento). Em produção usamos `migrate deploy`, que não usa shadow database.
psql "$SUPERUSER_CONNECTION_STRING" -c "
  CREATE ROLE adm3d_owner WITH LOGIN PASSWORD '<senha forte>';
  ALTER DATABASE <nome_do_banco> OWNER TO adm3d_owner;
"

# 2. Aponte DATABASE_URL para adm3d_owner e aplique as migrations já commitadas no repo
#    (prisma migrate deploy NÃO cria migration nova nem faz perguntas — é a ferramenta certa
#    para CI/produção; se ela detectar drift ou pedir confirmação, algo está errado, pare e
#    investigue em vez de forçar).
DATABASE_URL="postgresql://adm3d_owner:<senha>@<host>/<db>" npx prisma migrate deploy

# 3. Habilite RLS + grants (idempotente — pode rodar de novo com segurança se precisar)
DATABASE_URL="postgresql://adm3d_owner:<senha>@<host>/<db>" \
  npx prisma db execute --file prisma/sql/001_rls.sql

# 4. Crie app_user e app_system com senhas fortes e ÚNICAS (não reaproveite adm3d_owner nem
#    entre si), espelhando docker/init/01-roles.sql
psql "$SUPERUSER_CONNECTION_STRING" -c "
  CREATE ROLE app_user LOGIN PASSWORD '<outra senha forte>' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  CREATE ROLE app_system LOGIN PASSWORD '<outra senha forte>' NOSUPERUSER NOCREATEDB NOCREATEROLE BYPASSRLS;
  GRANT CONNECT ON DATABASE <nome_do_banco> TO app_user, app_system;
"
```

**Não rode `npm run db:seed` em produção** — o seed cria um tenant de demonstração com
credenciais conhecidas publicamente (`admin@demo.adm3d.com.br` / `Demo@12345`, documentadas
neste repo). Se algum dia precisar de dados de demonstração em produção, adapte o script para
gerar uma senha aleatória e não commitá-la.

## 3. Deploy do app (Vercel)

1. Importe o repositório na Vercel.
2. Configure as 5 variáveis de ambiente da seção 1 (Project Settings → Environment Variables).
3. Build command padrão (`npm run build`) e install command padrão (`npm install`) funcionam
   sem alteração — `npm install` roda `postinstall` → `prisma generate` automaticamente antes
   do `next build` (**sem esse hook, o build quebra**: o cliente Prisma gerado
   [`src/generated/prisma/`] fica fora do git de propósito, listado no `.gitignore`, e nada
   além do `postinstall` o recria numa instalação limpa — isso foi testado apagando a pasta e
   rodando `npm install` puro antes do hook existir, e o build falhava).
4. Deploy. O cookie de acesso (`adm3d_at`) só sai como `Secure` quando `NODE_ENV=production`
   (ver `src/lib/auth/cookies.ts`) — a Vercel seta isso automaticamente e serve tudo em HTTPS,
   então não precisa de configuração extra aí.

## 4. Evoluindo o schema depois do primeiro deploy

Este repo tem uma única migration (`prisma/migrations/*_init`), já que ainda não foi para
produção. Da próxima vez que o `prisma/schema.prisma` mudar:

1. Localmente: `npm run db:migrate` (roda `prisma migrate dev`, que gera um novo arquivo de
   migration a partir do diff e já aplica no banco local).
2. Se a mudança adicionar tabela/coluna tenant-scoped nova, adicione o nome dela nos dois
   lugares de `prisma/sql/001_rls.sql` (lista de `GRANT` e o array do `DO $$ ... FOREACH`).
3. Commit o novo arquivo em `prisma/migrations/`.
4. No deploy: `prisma migrate deploy` (roda as migrations pendentes, na ordem, sem gerar
   nada novo) seguido de `prisma db execute --file prisma/sql/001_rls.sql` de novo
   (idempotente) — nessa ordem, migrations antes do RLS, porque a tabela precisa existir antes
   da policy poder ser criada nela.

## 5. Checks recomendados antes de cada deploy

```bash
npm run lint
npx tsc --noEmit
npm test               # unitarios, sem banco
npm run test:integration  # precisa de um Postgres com migrate+RLS aplicados (ver README)
npx next build
```

Nenhum desses está automatizado em CI ainda (fora de escopo deste projeto por enquanto) — rode
manualmente, ou configure um workflow de CI que suba um Postgres efêmero (ex: serviço do GitHub
Actions) para o passo de `test:integration`.
