# 01 · Diagnóstico

Auditoria feita na branch `refactor/auditoria-limpeza-geral`, criada a partir de `updade_front_dados`
(commit `cde2c87`, igual no local e no remoto). Estado de cada item: **corrigido**, **parcial** ou **pendente**
(detalhes em `03`, `04` e `06`).

## Como o sistema funciona hoje

```
navegador -> frontend Next (3000) -> backend Nest/Fastify (3001, /api/v1) -> dados FastAPI (8000) -> Postgres
```

- **frontend** (`frontend/`): Next 16, React 19, React Query. Só conhece o backend (`NEXT_PUBLIC_API_URL`).
- **backend** (`backend/`): Nest 11 sobre Fastify, Prisma 7 (Supabase), cookies HttpOnly + JWT, CSRF, Helmet, CORS por lista.
  Rotas: `auth/*`, `admin/empresas/*` (protegidas por guards), `dashboard/*` (proxy com cache para o serviço de dados), `health`, `ping`.
- **dados** (`dados/`): FastAPI + SQLAlchemy + Pandas + Plotly, Postgres próprio. Rotas `/analise/*`, `/graficos/*`, `/kpis`,
  `/municipios`, `/referencias/*` e as administrativas `/ingestao`, `/pncp/*`, `/recarregar`. Escuta só em `127.0.0.1`.
- **deploy**: GitHub Actions (CI + Deploy), nginx, três units systemd, `deploy/remote-deploy.sh`.

## Contrato front ↔ backend ↔ dados (verificado)

| Trecho | Resultado |
|---|---|
| Front → backend | todos os caminhos `/dashboard/...` e `/auth/...` chamados pelo front existem no backend, com o mesmo método. Os filtros (`municipio_codigo`, `ano_inicio`, `ano_fim`) batem com o `DashboardQueryDto` (que rejeita campos extras). |
| Backend → dados | as 27 rotas chamadas pelo `MpeMappingClient` existem no OpenAPI do dados (lido da aplicação real); `/analise/mpe-anual` funciona por alias (`ALIASES`). Os filtros batem com `Filtros` do dados. 404 e 422 do dados são repassados com o mesmo status. |
| Autenticação | o front manda o cookie `access_token`; o CSRF usa `GET /auth/csrf` + header `X-CSRF-Token`. |

Nenhuma incompatibilidade de rota, método ou parâmetro encontrada. Os problemas de contrato são os de status HTTP (A3).

## Resumo

| Gravidade | Total | Corrigidos | Parciais | Pendentes |
|---|---|---|---|---|
| CRÍTICO | 0 | 0 | 0 | 0 |
| ALTO | 7 | 4 | 1 | 2 |
| MÉDIO | 11 | 3 | 1 | 7 |
| BAIXO | 12 | 6 | 0 | 6 |
| **Total** | **30** | **13** | **2** | **15** |

Nenhum segredo real foi encontrado nos arquivos rastreados nem no histórico (busca por padrão; ver `04`).
Por isso não há item CRÍTICO. O risco de produto mais sério (login simulado em produção) está em A4 como decisão sua.

## ALTO

| ID | Onde | Problema | Impacto | Estado |
|---|---|---|---|---|
| A1 | `backend/prisma/seed.ts` | O seed gravava hash **bcrypt**; o login valida **argon2id**. O ADMIN criado pelo seed nunca conseguia entrar (conferido: `argon2.verify` devolve `false`). | Sem administrador utilizável em ambiente novo. | corrigido |
| A2 | `backend/src/app.module.ts` | O logger padrão do pino-http gravava `req.headers` e `res.headers` inteiros: cookies `access_token`/`refresh_token`, `x-csrf-token` e o `set-cookie` do login iam para o journal (conferido com teste). | Sessões roubáveis por quem lê logs. | corrigido |
| A3 | `refresh-token.service.ts`, `auth.controller.ts` | Refresh ausente, inválido ou expirado lançava `Error` genérico, que o filtro global devolvia como **500** `ERRO_INTERNO` (e log de erro). | Front trata como falha do servidor; logs poluídos; contrato HTTP errado. | corrigido |
| A4 | `.github/workflows/deploy.yml` | O build de produção do front sai com `NEXT_PUBLIC_USE_MOCK_AUTH=true` e `..._MOCK_REGISTRATION=true`: o login real fica desligado e a tela de login oferece "demonstração" como empresa, gestor ou admin com um clique. | Em produção, qualquer visitante vê as áreas protegidas do front (com dados simulados). | **pendente (decisão)** |
| A5 | `backend/src/presentation/dashboard/*` | Todas as rotas `/dashboard/*` são públicas. A separação gratuito/premium (gestor) existe só no front, e o front usa sessão simulada. | Quem chama a API direto lê os mesmos dados de qualquer plano. | **pendente (decisão)** |
| A6 | `frontend/tests`, `package.json`, `ci.yml` | 7 dos 106 testes falhavam antes da auditoria (interface mudou) e o `vitest` não tinha script nem rodava no CI. | Regressões de front passavam sem aviso. | corrigido |
| A7 | `backend/package-lock.json`, `frontend/bun.lock` | `npm audit`: 11 vulnerabilidades no backend (9 altas); `bun audit`: 38 no front (4 críticas, incl. `next@16.3.8`). | Dependências com falhas conhecidas. | parcial: backend 11 → 4; front pendente |

## MÉDIO

| ID | Onde | Problema | Estado |
|---|---|---|---|
| M1 | `backend/src/main.ts` | Swagger em `/docs` sem autenticação, também em produção (conferido: `GET /docs` responde 200 no backend; `/api/docs` dá 404). Atrás do nginx fica inacessível, porque ele só encaminha `/health` e `/api/` ao backend; fica exposto se a porta 3001 for alcançável (M3). | pendente |
| M2 | `main.ts` (`trustProxy: true`), `login-throttler.guard.ts` | Com `trustProxy: true`, `request.ips[0]` é o IP do nginx (127.0.0.1) e `request.ip` é o primeiro valor do `X-Forwarded-For`, que o cliente controla. O limite do login acaba sendo **só por e-mail**, igual para todo mundo: quem erra a senha 5 vezes de qualquer lugar trava o login da vítima por 1 minuto. | pendente |
| M3 | `main.ts` | O backend escuta em `0.0.0.0:3001` e a unit não restringe. O nginx usa `127.0.0.1`; se a porta estiver aberta no firewall, a API fica acessível sem o nginx. | pendente |
| M4 | `backend/src/config/env.ts` | `JWT_SECRET` e `COOKIE_SECRET` têm valor padrão de desenvolvimento no schema. O JWT lê `process.env` direto e falha se faltar, mas o `COOKIE_SECRET` passa a usar o padrão. Agora há aviso em produção; tornar obrigatório pode derrubar um servidor cujo `.env.backend` não tenha as chaves. | parcial |
| M5 | `dados/app/routes/ingestao_router.py`, `pncp_router.py`, `referencias.py` | `POST /ingestao`, `/pncp/ingestao`, `/recarregar` não têm autenticação; a proteção é só escutar em `127.0.0.1` e o nginx não expô-las. | pendente |
| M6 | `dados/requirements.txt` | 25 pacotes sem uso (streamlit e dependências, ferramentas de lint, GitPython): instalação mais lenta e superfície de ataque maior. | corrigido |
| M7 | `auth.controller.ts` | Bloco de cookies (e leitura de `COOKIE_SAME_SITE`) copiado em `login` e `refresh`. | corrigido |
| M8 | `backend/src/config/logger.module.ts`, `test/epic-01/atl-0106` | `SafeLoggerModule` (logger com redação e sem stack) não é importado por ninguém; o teste ATL-0106 sobe um módulo sem logger, então não prova nada sobre logs. | pendente |
| M9 | `main.ts` | `COOKIE_SECRET` lido de `process.env` em vez do `loadEnv` já validado. | corrigido |
| M10 | `backend` (`npm run lint`) | 2.225 problemas (a maioria `prettier`); o script `lint` roda com `--fix`, o que reformataria o repositório inteiro. 319 não são de formatação (tipagem insegura em testes e adaptadores). | pendente |
| M11 | `infrastructure/auth/*`, `mpe-mapping.client.ts` | `JWT_*` e `MPE_MAPPING_*` lidos direto de `process.env` em 4 pontos, fora do `loadEnv`. | pendente |

## BAIXO

| ID | Onde | Problema | Estado |
|---|---|---|---|
| B1 | `main.ts` | `console.log` das origens do CORS em todo boot. | corrigido |
| B2 | `login-throttler.guard.ts`, 3 testes do backend, 1 do front | Imports sem uso. | corrigido |
| B3 | `env.ts` | O controller aceitava `COOKIE_SAME_SITE=strict`, o schema não. | corrigido |
| B4 | `auth.controller.ts` | Swagger descrevia e-mail e senha do login como *query*, mas são corpo. | corrigido |
| B5 | `frontend/src/shared/lib/http.ts` | Comentário citava o Render, que não é mais o ambiente. | corrigido |
| B6 | `backend/.env.example`, `dados/.env.example` | Variáveis declaradas e nunca lidas sem aviso (`SUPABASE_*`, `REDIS_URL`, `GOOGLE_MAPS_API_KEY`, `STORAGE_BUCKET_PRIVATE`, `LOG_LEVEL`); `KPI_META_SHARE_MPE` usada e não documentada. | corrigido |
| B7 | `dados/app/kpis/kpis.py` | `KPI_META_SHARE_MPE` não usa o prefixo `DADOS_` das demais. | pendente |
| B8 | raiz do repositório | Existe um `.env` na raiz (ignorado pelo git) que o `docs/AMBIENTE.md` diz não existir. | pendente |
| B9 | `dados/app/main.py` | CORS do dados libera só `localhost:3000`; só o backend chama o dados, então a configuração não tem efeito. | pendente |
| B10 | `dados/app/ingestion/testes/`, `dados/teste.py` | Scripts de teste manual dentro do pacote `app` (vão no pacote de release). | pendente |
| B11 | `main.ts` (hook CSRF) | Quando o CSRF falha, a promessa do hook nunca resolve (a resposta já foi enviada; funciona e é coletada pelo GC). | pendente |
| B12 | `test/epic-03/atl-0310` | Falhou uma vez em quatro execuções completas (timeout sob carga, 21 s); sozinho passa. | pendente |

## Observação sobre o que **não** é problema

`@fastify/static` parece sem uso (nenhum `import`), mas o Swagger UI o exige em tempo de execução. Tentei removê-lo e
3 suítes falharam (a aplicação não subia); a dependência foi restaurada. Também não são problemas: `cn` (pacote oficial do shadcn),
`rxjs`, `pg`, `pino` (peers do Nest/Prisma), `dotenv` (prisma.config e seed).
