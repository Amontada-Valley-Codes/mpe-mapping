# 02 · Plano de refatoração

Princípios: preservar o que funciona, mudanças pequenas e verificáveis, nada que altere regra de negócio, endpoint
público ou estado de produção sem a sua decisão.

## Ordem executada

| Fase | Item | Por quê nesta ordem | Teste antes/depois |
|---|---|---|---|
| 0 | Linha de base (backend, front, dados) | Saber o que já falhava antes de mexer | ver `05` |
| 1 | A2 logs com credenciais | Maior risco de segurança, correção isolada (1 arquivo novo + 1 linha) | teste novo com servidor HTTP real |
| 2 | A3 refresh → 401, M7 cookies, B3, B4 | Mesmo arquivo; o erro novo é um `AppError` já suportado pelo filtro | testes de serviço e de rota |
| 3 | A1 seed com argon2 | Bug de acesso; remove a dependência `bcryptjs` | verificação do hash com o hasher do login |
| 4 | M9, B1, B2 bootstrap | Limpeza do `main.ts` depois que o comportamento está coberto | suíte completa |
| 5 | A7 backend `npm audit fix` | Só dentro das faixas declaradas, depois das correções de código | suíte completa ×3 + build + `prisma generate` |
| 6 | A6 testes do front, script e CI | Só entra no CI depois de ficar verde | vitest 106/106, lint, build |
| 7 | M6 requirements do dados | Verificado em venv novo, sem tocar no código | `pip check` + 131 testes |
| 8 | B6 exemplos de env | Só documentação | — |

## Dependências entre itens

- A3 e M7 mexem no mesmo controller: feitos juntos para não duplicar a edição.
- A1 depende de o hasher do login ser a fonte única (`Argon2PasswordHasher`).
- O passo de CI do front (A6) depende de os testes estarem verdes.
- A7 foi feito **depois** das correções para separar o efeito das duas coisas se algum teste falhasse.

## O que foi deliberadamente deixado de fora (precisa da sua decisão)

| Item | Motivo de não executar | Decisão necessária |
|---|---|---|
| A4 login simulado em produção | Mudar `deploy.yml` desliga as "demonstrações" do site no ar | Manter a demo? Se não, trocar para `false` e ter admin real (A1 já corrige o seed) |
| A5 `/dashboard/*` público | Colocar autenticação muda o contrato com o front e a regra de plano | Quais rotas são só de assinantes? |
| M2 `trustProxy` | A forma certa depende de quantos proxies há (nginx + túnel Cloudflare) | Quantos saltos confiáveis? Há `CF-Connecting-IP`? |
| M3 bind 0.0.0.0 | Pode haver outro consumidor da porta 3001 | Confirmar firewall; se só o nginx usa, escutar em `127.0.0.1` |
| M4 segredos obrigatórios | Pode derrubar o backend se faltar chave no `.env.backend` do servidor | Conferir o `.env.backend` do servidor e então tornar obrigatório |
| A7 front, A7 swagger 12 | Atualizar `next` e o Swagger (versão maior) exige testes manuais no navegador | Janela para atualizar |
| M5 rotas admin do dados | Exigiria token entre backend e dados | Aceitar o risco (porta só local) ou criar token interno |
| M10 lint do backend | Formatar tudo gera diff gigante e mistura com a lógica | Fazer um commit só de `prettier --write`, isolado |
| Swagger em produção | Mudar `/docs` mexe em endpoint público | Desligar em produção? |

## Critério de "concluído"

Item só vira *corrigido* quando houve verificação própria (teste novo, comando ou comparação) registrada em `05`.
