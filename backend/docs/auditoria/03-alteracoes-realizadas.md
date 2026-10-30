# 03 · Alterações realizadas

Todas na branch `refactor/auditoria-limpeza-geral`; nada foi enviado ao GitHub. Os hashes abaixo são os da branch.

| Commit | O que mudou | Por quê |
|---|---|---|
| `a35e2ac` fix(backend): refresh token inválido ou ausente responde 401 | Novo `src/domain/errors/sessao-invalida.error.ts` (`AppError`, 401, código `SESSAO_INVALIDA`). `RefreshTokenService` e `AuthController.refresh` lançam esse erro (mesmas mensagens de antes). As opções dos cookies de login e refresh viraram a função `definirCookiesDeSessao`. A documentação do login usa `@ApiBody(LoginDto)` em vez de `@ApiQuery`. | A3, M7, B4 |
| `b8f416d` fix(backend): seed do admin usa argon2id | `prisma/seed.ts` usa `Argon2PasswordHasher` (o do login). Removida a dependência `bcryptjs` (`package.json` e lock). | A1 |
| `e704cad` refactor(backend): bootstrap lê o env uma vez | `main.ts`: `loadEnv()` no início, `COOKIE_SECRET` vem dele, `console.log` das origens removido, aviso (`Logger`) se faltar `JWT_SECRET`/`COOKIE_SECRET` em produção. `env.ts`: `COOKIE_SAME_SITE` aceita `strict`. Imports sem uso removidos (throttler e testes). | M9, B1, B2, B3, M4 (parcial) |
| `e1cae4a` chore(backend): npm audit fix | Só o `package-lock.json`, dentro das faixas já declaradas. 11 → 4 vulnerabilidades. | A7 (backend) |
| `8d9aa4b` test(front): testes alinhados à interface atual e rodando no CI | `tests/municipality-search.test.ts` reescrito para o dropdown e para os cards atuais; `tests/empresa-v2.test.ts` com o texto atual do prazo; import sem uso em `registration-flow.test.ts`; `package.json` ganha `"test": "vitest run"`; `ci.yml` (job `web`) passa a rodar `bun run lint` e `bun run test` antes do build. | A6, B2 |
| `393f8e5` docs(front): comentário do timeout | Comentário sem o Render. | B5 |
| `94551a0` chore(dados): requirements.txt | 25 pacotes removidos (lista em `04`/abaixo), mesmos pins para o resto. | M6 |
| `69d77a3` fix(backend): logs sem cookies de sessão nem CSRF | Novo `src/config/log-redaction.ts` usado em `AppModule` (`pinoHttp.redact`). Teste novo em `test/epic-01/atl-0106.logger.test.ts`. | A2 |
| `1896c92` docs(env): exemplos | `backend/.env.example` e `dados/.env.example` marcam variáveis reservadas e documentam `KPI_META_SHARE_MPE`. | B6 |
| (este commit) docs(auditoria) | `docs/auditoria/*` | relatórios |

## Pacotes removidos do `dados/requirements.txt`

`altair`, `astroid`, `attrs`, `blinker`, `dill`, `gitdb`, `GitPython`, `isort`, `itsdangerous`, `Jinja2`, `jsonschema`,
`jsonschema-specifications`, `mccabe`, `pillow`, `platformdirs`, `protobuf`, `pydeck`, `referencing`, `rpds-py`, `smmap`,
`streamlit`, `tenacity`, `toml`, `tomlkit`, `watchdog`. Mantidos de propósito: `tzdata` e `colorama` (necessários em
Windows/containers mínimos) e `pyarrow` (o pandas 3 muda o tipo de texto conforme ele esteja instalado; mantê-lo preserva o comportamento atual).

## Não alterado, de propósito

Rotas, contratos, regras de negócio, schema do banco e migrações, design do front, `deploy.yml` (mock auth),
nginx, systemd, `trustProxy`, Swagger, versões do `next`/Swagger. Nenhum arquivo foi apagado.
