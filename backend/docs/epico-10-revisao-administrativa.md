# Épico 10 — Revisão e decisão administrativa de cadastros

O ADMIN revisa cadastros de MPE, abre os documentos por URL temporária e toma uma decisão explícita e
auditada: **aprovar**, **solicitar correção** ou **rejeitar**.

## Fluxo de estados

```
DOCUMENTOS_PENDENTES --(4 tipos enviados)--------------> PROCESSANDO     (sistema, no upload)
PROCESSANDO ----------(4 documentos LIDOS)--------------> EM_ANALISE      (sistema, no worker)
PROCESSANDO ----------(todos terminaram, algum ruim)----> CORRECAO_NECESSARIA
EM_ANALISE -----------(ADMIN aprova)--------------------> APROVADO
EM_ANALISE -----------(ADMIN pede correção)-------------> CORRECAO_NECESSARIA
EM_ANALISE -----------(ADMIN rejeita)------------------> REJEITADO
CORRECAO_NECESSARIA --(MPE reenvia documento)----------> PROCESSANDO
```

As regras ficam em `domain/transitions/cadastro.transitions.ts`. Aprovar vale **só a partir de EM_ANALISE**
(reativar um cadastro BLOQUEADO é outra decisão e exige motivo).

## Rotas (`/api/v1`)

| Rota | Quem | O que faz |
|---|---|---|
| `GET /admin/cadastros/pendentes` | ADMIN | Cadastros em análise (paginado, busca por CNPJ/nome) |
| `GET /admin/cadastros` | ADMIN | Todos, com filtro `status` |
| `GET /admin/cadastros/:empresaId` | ADMIN | Análise completa (declarados, OpenCNPJ, conferência com motivo, 4 documentos com todas as versões, histórico de correções). **O acesso é auditado** |
| `GET /admin/documentos/:documentoId/url` | ADMIN | URL assinada (120 s), com emissão auditada |
| `GET /admin/cadastros/:empresaId/auditoria` | ADMIN | Linha do tempo: análises abertas, documentos vistos e decisões, com responsável e data (paginada) |
| `POST /admin/cadastros/:empresaId/aprovar` | ADMIN | Aprova (idempotente) |
| `POST /admin/cadastros/:empresaId/solicitar-correcao` | ADMIN | `{ tipoDocumento, motivo }` |
| `POST /admin/cadastros/:empresaId/rejeitar` | ADMIN | `{ motivo }` |
| `GET /mpe/cadastro/status` | MPE | Status do **próprio** cadastro |

A rota antiga `GET /mpe/documentos/:id/url-assinada` foi **removida** (duplicava a do ADMIN).

## Garantias

- **Decisão atômica**: mudança de estado, `DecisaoCadastro`, auditoria e notificação (outbox) são gravadas
  na mesma transação. Se a auditoria falhar, nada é gravado.
- **Sem decisão duplicada**: a troca de estado é um `UPDATE ... WHERE statusCadastro IN (...)`
  (`EmpresaRepository.transicionarStatus`). Quem perde a corrida recebe `409`. Aprovar de novo um cadastro
  já aprovado responde `200` com `jaAprovado: true`, sem novos efeitos.
- **Serviços externos fora da transação**: geocodificação e e-mail rodam **depois do commit**. Se falharem,
  a aprovação continua válida; a localização fica `PENDENTE` (refeita na próxima chamada de aprovar) e a
  notificação fica na outbox.
- **Aprovação exige** os 4 tipos com versão atual em `LIDO` (`domain/empresas/documentos-obrigatorios.ts`).
  A resposta `422` lista quais tipos estão pendentes.
- **Sem vazamento**: respostas são DTOs próprios. Não saem `storageKey`, hashes, `usuarioId`, nem o ID do
  administrador para o MPE. O MPE vê o estado dos documentos em linguagem própria (`EM_PROCESSAMENTO`, etc.).
- **Retenção**: rejeitar **não apaga** nenhum documento (banco ou storage). A auditoria registra
  `documentos: RETIDOS`. Não existe rotina de retenção/exclusão neste épico.

## Notificações (outbox)

`NotificacaoCadastro` guarda uma linha por decisão. `NotificacoesCadastroService` envia após o commit e o
`NotificacoesCadastroJob` (a cada 60 s, no processo da API) reenvia o que ficou pendente, até 5 tentativas.
O envio usa chave de idempotência (`cadastro-decisao-<id>`). Sem `RESEND_API_KEY` o envio falha com o código
`NAO_CONFIGURADO` e a notificação aguarda a configuração.

## Configuração

- `GOOGLE_MAPS_API_KEY` é **opcional**: sem ela a API sobe e a localização fica `PENDENTE`.
- `DOCUMENT_SIGNED_URL_EXPIRES_IN_SECONDS` (padrão 120).

## Banco

Migration `20261102120000_add_decisao_tipo_documento_e_notificacao_cadastro` (aditiva): coluna
`DecisaoCadastro.tipoDocumento` e tabela `NotificacaoCadastro`. Aplicar com `prisma migrate deploy`.
Não use `migrate dev`/`reset` no banco compartilhado (há divergência histórica de migrations).

## Testes

- Unitários e HTTP (banco em memória): `npm test -- epic-10` e specs em `src/application/auth/services`.
  Os testes HTTP sobem o `AppModule` real (guards, pipes, filtro de erros, versionamento) trocando só as bordas.
- Persistência real: `test/epic-10/decisoes-persistencia-real.test.ts` (corrida, rollback, FKs). Só roda com
  `DATABASE_TEST_URL` apontando para um PostgreSQL **local descartável** (ver `epico-08-processamento-assincrono.md`).

## Pendências conhecidas

- Nada grava linhas em `Conferencia`: o relatório de divergências funciona, mas só mostra dados quando o
  pipeline do Épico 9 passar a persistir as conferências. O `motivo` de cada campo vem de
  `Conferencia.detalhes.motivo` (o Épico 9 deve gravá-lo); sem ele, sai um texto fiel ao resultado.
- Geocodificação `PENDENTE` só é refeita quando o ADMIN chama aprovar de novo; não há job de retentativa.
- Retenção de documentos rejeitados: política e rotina de expiração ainda não definidas.
