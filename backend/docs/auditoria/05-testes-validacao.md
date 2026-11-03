# 05 · Testes e validação

Máquina local, Linux. Postgres descartável em Docker na porta 55432 (`audit-pg`), nunca o banco do `mpe_dados`.
Nenhuma rotina de ingestão, migração ou escrita em banco real foi executada.

## Linha de base (antes de qualquer alteração, em `cde2c87`)

| Parte | Comando | Resultado |
|---|---|---|
| backend | `npm run typecheck` | sem erros |
| backend | `npm test` | 40 suítes, **300 testes passando** |
| backend | `npx eslint "{src,test}/**/*.ts"` | **2.225 problemas** (2.143 erros, 82 avisos); 1.906 são formatação `prettier`. Já existia. |
| frontend | `bun run lint` | 0 erros, 1 aviso (`waitFor` sem uso) |
| frontend | `bunx vitest run` | 13 arquivos, **7 testes falhando** (2 arquivos), 99 passando. Não rodava no CI. |
| frontend | `bun run build` | ok |
| dados | `pytest tests -q` (Postgres de teste) | **131 passando, 1 ignorado** |

## Depois das alterações

| Parte | Comando | Resultado |
|---|---|---|
| backend | `npm run typecheck` | sem erros |
| backend | `npm test` | 40 suítes, **302 testes passando** (+2 novos: refresh sem cookie → 401; log sem credenciais) |
| backend | `npm run build` | ok |
| backend | `npx prisma generate` (após `audit fix`) | ok (7.10.1) |
| backend | `npm ci --dry-run` | ok (lock consistente com `package.json`) |
| backend | `npx tsc --noEmit --noUnusedLocals` | só o código gerado do Prisma |
| frontend | `bun run lint` | **0 problemas** |
| frontend | `bun run test` (novo script) | 13 arquivos, **106 testes passando** |
| frontend | `bun run build` | ok (saída 0) |
| dados | `pytest tests -q` em venv novo criado só com o `requirements-dev.txt` novo | **131 passando, 1 ignorado**; `pip check` sem conflitos |
| contrato | OpenAPI do dados × `MpeMappingClient` × controllers do backend × chamadas do front | tudo existe (ver `01`) |

## Falhas

- **Preexistentes e corrigidas:** os 7 testes do front (A6).
- **Preexistente e não corrigida:** 2.225 avisos de lint do backend (M10).
- **Introduzida por mim e desfeita:** remover `@fastify/static` quebrou 3 suítes (o Swagger UI o exige). Revertido; a suíte voltou a 301 e depois 302.
- **Intermitente:** `atl-0310.login-rate-limit` falhou uma vez em quatro execuções completas após o `npm audit fix` (timeout de 21 s sob carga); sozinho e em duas execuções completas seguintes passou. Não consegui atribuir a causa; está em B12.

## Verificações próprias (além da suíte)

- Seed: `argon2.verify(hash bcrypt)` devolve `false` (bug); o hash gerado pelo novo seed é `argon2id` e é aceito pelo `Argon2PasswordHasher`.
- Logs: sem `redact`, um servidor HTTP real registra `cookie` e `set-cookie` com os tokens; com `logRedaction`, nada aparece.
- IP do cliente: com `trustProxy: true`, `X-Forwarded-For: 6.6.6.6, 203.0.113.9` e socket `127.0.0.1` dá `ip=6.6.6.6` e `ips[0]=127.0.0.1`.
- Swagger: `/docs` responde 200 direto no backend; `/api/docs` e `/api/v1/docs` dão 404.

## Não executado

| O quê | Motivo |
|---|---|
| `npm run test:e2e` (banco real) | exige banco; não toquei em nenhum |
| `pip-audit`, `gitleaks` | não instalados |
| Teste manual no navegador (login, filtros, gráficos) | não feito; o build e os testes de componentes cobrem só parte |
| Comparação de desempenho antes/depois | não houve otimização de desempenho: nenhuma foi demonstravelmente necessária |
| Testes de integração do front contra o backend real | sem ambiente |
