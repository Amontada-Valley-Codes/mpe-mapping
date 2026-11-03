# 04 · Segurança

Nenhum valor de credencial aparece neste relatório.

## O que foi verificado

| Verificação | Como | Resultado |
|---|---|---|
| Segredos nos arquivos rastreados | `git grep` por padrões (JWT, chaves AWS/Google/Stripe/GitHub, chave privada, URL de banco com senha, `service_role`) | Só placeholders (`user:password@...`, `<pipeline_senha>`) em `.env.example`, README e testes. |
| Segredos no histórico (todas as branches) | `git log --all -S/-G` por URL de banco com senha e por atribuições `*_SECRET`/`*_TOKEN`/`*_KEY`/`SERVICE_ROLE` | Só placeholders e linhas do schema `env.ts`. Um `backend/.env` foi versionado uma vez (commit `3495f25`, agosto) contendo apenas `PORT`. |
| `.env` versionado | `git ls-files` | Só os três `.env.example`. O `.gitignore` bloqueia `.env`, `.env.*` (exceto `.env.example`), `/banco-dados/` e `.claude`. |
| SQL injection | Busca por SQL montado com f-string/format em `dados/app` e `backend` | Consultas parametrizadas (SQLAlchemy `text` com bind, Prisma). O único SQL com f-string é `REFRESH MATERIALIZED VIEW {view}` em `database/views.py`, e `view` vem de uma tupla constante. |
| XSS | Busca por `dangerouslySetInnerHTML`/`innerHTML`/`eval` no front | Nenhuma ocorrência. |
| Armazenamento no navegador | Busca por `localStorage`/`sessionStorage` | Rascunho do cadastro de empresa (`company-draft.ts`, com filtro `safeCompanyDraft`) e um aviso dispensado; sem tokens. |
| Autenticação e autorização | Leitura de `auth.controller`, guards, testes ATL-03xx/04xx | Cookies HttpOnly, `Secure` em produção, argon2id, refresh com rotação e revogação, CSRF em métodos mutáveis, `Origin` obrigatório, CORS por lista. `admin/empresas/*` exige `AuthGuard` + `RolesGuard(ADMIN)`. |
| Dependências | `npm audit --omit=dev` (backend), `bun audit --prod` (front) | Ver abaixo. `pip-audit` **não foi executado** (ferramenta não instalada). |
| Logs | Teste com servidor real e leitura da configuração | Corrigido (S2). |

## Problemas e correções

| ID | Problema | Estado |
|---|---|---|
| S1 (A1) | Seed do admin com hash que o login rejeita | **Corrigido** e verificado (hash do seed validado pelo hasher do login). |
| S2 (A2) | Cookies de sessão, CSRF e `set-cookie` nos logs | **Corrigido** (`log-redaction.ts`) e testado, com controle negativo mostrando o vazamento sem a redação. **Ação pendente:** logs antigos já gravados no servidor (`journalctl -u atlas-backend`) podem conter tokens de refresh; os refresh tokens expiram em 7 dias, mas vale rotacionar `JWT_SECRET` ou revogar as sessões se esses logs foram compartilhados. |
| S3 (A3) | Erro 500 em refresh inválido | **Corrigido** (agora 401). |
| S4 (A4) | Login simulado nas builds de produção | **Pendente**, depende de você (ver `06`). |
| S5 (A5) | `/dashboard/*` público | **Pendente**, decisão de produto. |
| S6 (A7) | Dependências vulneráveis | **Backend:** 11 → 4 (3 moderadas, 1 alta, todas em `js-yaml` via `@nestjs/swagger`, correção exige Swagger 12). **Front:** 21 em produção (2 críticas, 8 altas, entre elas `next`, `zod`, `undici`, `qs`, `body-parser`, `fast-uri`) e 38 no total; **pendente**. |
| S7 (M2) | Limite de login só por e-mail (IP é sempre o do nginx) e `trustProxy: true` aceitando `X-Forwarded-For` do cliente | **Pendente**: bloqueio de conta por terceiros (5 tentativas/min) e brute force distribuído limitado só pelo e-mail. |
| S8 (M3) | Backend escuta em `0.0.0.0:3001` | **Pendente**: confirmar que a porta não está aberta ao público. |
| S9 (M4) | Segredos JWT/cookie com valor padrão de desenvolvimento no schema | **Parcial**: aviso em produção; tornar obrigatório depende de conferir o servidor. O deploy cria os dois no primeiro `.env.backend`; um servidor migrado do `.env` antigo pode não ter `COOKIE_SECRET`. |
| S10 (M5) | `POST /ingestao`, `/pncp/ingestao`, `/recarregar` sem autenticação no dados | **Pendente**, mitigado por `--host 127.0.0.1` e porque o nginx não as expõe. Qualquer processo local do servidor pode disparar ingestões. |
| S11 (M1) | Swagger `/docs` sem autenticação | **Pendente**, inacessível via nginx; exposto se S8 for verdadeiro. |
| S12 | Cadeia de suprimentos | `ci.yml`/`deploy.yml` usam `actions/*@v4/v5` por tag e baixam `cloudflared` de `releases/latest`. Registrado, **não alterado**. Recomendo fixar por commit SHA e versão. |

## Ações que exigem você

1. Decidir A4/A5 (login simulado e dados públicos).
2. Conferir no servidor: `JWT_SECRET` e `COOKIE_SECRET` em `.env.backend`, firewall da porta 3001, quantos proxies há na frente do backend.
3. Rotacionar `JWT_SECRET` (derruba as sessões atuais) se os logs do backend já foram copiados para fora do servidor.
4. Rodar um scanner dedicado de segredos no histórico completo (`gitleaks`/`trufflehog`); a minha busca foi por padrões e não substitui isso.
5. Rodar `pip-audit -r dados/requirements.txt` e planejar a atualização do `next`.
