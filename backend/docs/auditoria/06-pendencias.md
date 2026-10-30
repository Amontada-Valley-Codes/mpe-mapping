# 06 · Pendências, riscos e recomendações

## Antes do merge (recomendado)

1. Ler o diff: `git diff main...refactor/auditoria-limpeza-geral --stat` (poucos arquivos de código; o maior é o `package-lock.json`).
2. No servidor, conferir que `.env.backend` tem `JWT_SECRET`, `JWT_ISSUER`, `JWT_AUDIENCE` e `COOKIE_SECRET`
   (o backend passa a usar o `COOKIE_SECRET` do `loadEnv`; antes o plugin de cookie recebia `undefined` quando a variável não existia).
3. Fazer o login e o refresh uma vez em um ambiente de teste com banco, para ver o 401 e os cookies funcionando.
4. Rodar o CI no PR: ele agora também roda o lint e os testes do front.
5. Se for rodar o seed em ambiente novo: `SEED_ADMIN_PASSWORD` precisa ter 12+ caracteres (regra que já existia).

## Riscos de regressão das minhas alterações

| Alteração | Risco | Mitigação |
|---|---|---|
| Refresh inválido responde 401 | Um cliente que tratava o 500 como "tente de novo" muda de comportamento. O front trata `HttpError`; o `refreshSessionAction` mostra a mensagem de 401. | Teste novo; mensagens iguais às antigas. |
| `COOKIE_SECRET` do `loadEnv` | Se faltava a variável, antes o plugin de cookie ficava sem segredo; agora usa o valor padrão de desenvolvimento (cookies não são assinados hoje, então não muda o comportamento). | Aviso em produção. |
| Redação de logs | Quem lia `cookie`/`x-csrf-token` nos logs para depurar deixa de ver. | Intencional. |
| `npm audit fix` | Fastify/Prisma/Zod subiram dentro da faixa; 1 execução completa teve um timeout em `atl-0310`. | Suíte completa passou 3 vezes depois; rodar também o `test:e2e` com banco antes do merge. |
| `requirements.txt` enxuto | Algum script fora do `app/` que usasse `streamlit`/`jinja2`. | Busca no repositório: nenhuma referência. Pacote de release leva só `dados/app` + `requirements.txt`. |
| CI roda lint e testes do front | Um teste dependente de fuso horário pode falhar no runner (UTC). Passa em UTC-3 aqui. | Os testes de prazo usam datas fixas. |

## Decisões que são suas

| ID | Decisão | Recomendação |
|---|---|---|
| A4 | Manter `NEXT_PUBLIC_USE_MOCK_AUTH/REGISTRATION=true` no `deploy.yml`? | Se o site no ar não é só uma demonstração, trocar para `false`. O seed agora cria um admin que consegue entrar. |
| A5 | Quais rotas `/dashboard/*` exigem login/plano? | Definir, proteger no backend com `AuthGuard` e ajustar o front. |
| M2 | `trustProxy` e IP do limite de login | Trocar `true` pelo número real de saltos, ou ler `CF-Connecting-IP`; considerar limitar também por IP. |
| M3 | Porta 3001 em `0.0.0.0` | `HOST=127.0.0.1` na unit, se só o nginx usa. |
| M4 | Exigir `JWT_SECRET`/`COOKIE_SECRET` em produção | Depois de conferir o servidor, trocar os defaults do schema por obrigatório quando `NODE_ENV=production`. |
| M5 | Autenticação nas rotas de ingestão do dados | Token interno (`X-Internal-Token`) enviado pelo backend, ou manter só local e documentar. |
| M1 | Swagger em produção | Registrar só quando `NODE_ENV !== 'production'` ou atrás de autenticação. |

## Pendências técnicas (sem urgência)

- **Dependências do front:** atualizar `next` (pinado em `16.3.8`) e demais; testar no navegador.
- **Swagger 12** (versão maior) para zerar o `npm audit`.
- **Lint do backend (M10):** um commit só de `prettier --write`, e trocar o script `lint` para não rodar `--fix`; tratar os 319 avisos de tipagem aos poucos.
- **`SafeLoggerModule` (M8):** decidir entre adotar (ele corta stack e mensagem de erro, o que dificulta depurar) ou apagar; reescrever o ATL-0106 para usar o logger real.
- **Segredos fora do `loadEnv` (M11):** `JwtAccessTokenService`, `JwtAccessTokenVerifier` e `MpeMappingClient` leem `process.env` direto; centralizar em um `ConfigService` injetado.
- **`KPI_META_SHARE_MPE` (B7):** renomear para `DADOS_KPI_META_SHARE_MPE` junto com o `.env.dados` do servidor.
- **`.env` na raiz (B8):** conferir e apagar localmente se for resto do arquivo único antigo.
- **CORS do dados (B9)** e **scripts de teste manual em `dados/app/ingestion/testes` (B10):** remover do pacote de release.
- **Hook de CSRF (B11):** resolver a promessa também quando o plugin responde 403.
- **`atl-0310` (B12):** investigar o timeout intermitente (hash argon2 sob carga).
- **Dedup do front:** a pasta de contratos (`*-contracts.ts`) repete parsers do formato de gráfico do dados; avaliar um módulo único. Não mexi: afeta todos os gráficos e não há teste de tela.
- **Arquivos grandes do front** (`CompanyRegistrationForm` 728 linhas, `LandingMunicipio` 635, `EvolutionSection` 595): candidatos a divisão, sem urgência.
- **Supply chain do CI:** fixar actions por SHA e a versão do `cloudflared`.
- **Performance:** não apliquei nada. O backend já tem cache (10 min), junção de pedidos iguais e limite de 3 consultas simultâneas ao dados; o dados tem cache em memória e views materializadas. Medir antes de mexer.
- **Fora da minha mão:** rotacionar `JWT_SECRET` se os logs antigos circularam (ver `04`).

## O que não foi tocado

Banco, migrações, modelos Prisma, regras de negócio, endpoints públicos, `deploy.yml`, nginx, systemd, versões do `next`.
