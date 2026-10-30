# Épico 08 — Processamento assíncrono de documentos

O upload termina rápido e a leitura do documento (segurança, texto, OCR, confiança) acontece depois, em um
**worker** separado, com Redis e BullMQ. Este documento descreve a arquitetura, as regras e como operar.

## 1. Visão geral

```
 navegador
    │  POST /api/v1/mpe/documentos/:tipo  (multipart)
    ▼
 API (Nest) ──► valida tipo/PDF ──► Cloudinary (quarentena, privado)
    │                                   │
    │   transação curta                 │
    ├─► PostgreSQL: Documento (EM_QUARENTENA) + ProcessamentoDocumento   ◄── outbox
    │
    ├─► Redis/BullMQ: job "documento:{id}:v{versao}"   (depois do commit)
    │
    └─► 202 { documentoId, versao, status }      ← resposta sem esperar OCR

 Worker (processo separado, node dist/src/worker.js)
    │  consome a fila "documentos"
    ▼
 ProcessarDocumentoUseCase (orquestrador)
    baixar arquivo ► conferir SHA-256 ► scanner ► promover da quarentena
    ► texto nativo (PDF.js) ► páginas sem texto: renderizar + preparar imagem + OCR
    ► confiança por página e geral ► ilegibilidade
    ► UMA transação: estado + análise + páginas + processamento (+ cadastro)

 GET /api/v1/mpe/documentos/:id/processamento   ← o frontend acompanha por aqui
```

O worker é só o executor; as regras ficam no caso de uso. Os serviços dos Épicos 06 e 07 foram **reutilizados**,
não recriados: `DocumentoTextoPdfService`, `DocumentoPaginaOcrService`, `DocumentoRenderizadorPdfService`,
`DocumentoPreparadorImagemService`, `DocumentoConfiancaService`, `DocumentoLegibilidadeService`,
`DocumentoTimeoutService`, `OcrProvider` / `TesseractOcrProvider` e `DocumentStoragePort` / `CloudinaryProvider`.

## 2. Onde está cada coisa

| Camada | Arquivo | Papel |
|---|---|---|
| Aplicação | `use-cases/receber-documento.use-case.ts` | upload: quarentena, persistência atômica, enfileirar |
| Aplicação | `use-cases/processar-documento.use-case.ts` | orquestração completa do processamento |
| Aplicação | `use-cases/reenfileirar-processamentos-pendentes.use-case.ts` | relay do outbox |
| Aplicação | `use-cases/consultar-processamento-documento.use-case.ts` | endpoint de status |
| Aplicação | `processamento/job-id.ts`, `processamento/classificar-erro.ts` | jobId determinístico; erro temporário x definitivo; mensagens seguras |
| Domínio | `entities/processamento-documento.entity.ts`, `repositories/processamento-documento.repository.ts` | contrato de persistência |
| Infra | `infrastructure/queue/redis.config.ts` | opções de conexão (API x worker) |
| Infra | `infrastructure/queue/bullmq-fila-processamento-documento.ts` | produtor da fila |
| Infra | `infrastructure/queue/documentos-worker.ts`, `documentos-worker-eventos.ts` | worker, concorrência, eventos e logs |
| Infra | `infrastructure/providers/scanner-basico.provider.ts` | verificação mínima de PDF (ver seção 11) |
| Apresentação | `presentation/documentos/*` | controller, módulos, job do reenfileirador |
| Entrada | `src/worker.ts`, `src/worker.module.ts` | processo do worker (sem HTTP) |

(Caminhos de aplicação relativos a `backend/src/application/documentos/`.)

## 3. Estados do documento

Não há enum novo: o andamento é o próprio `StatusDocumento`, com as transições de
`domain/transitions/documento.transitions.ts`.

```
RECEBIDO ─► EM_QUARENTENA ─┬─► VALIDADO ─► AGUARDANDO_PROCESSAMENTO ─► EXTRAINDO_TEXTO ─┬─► LIDO
 (upload, sistema)         │     (scan seguro: o worker faz os três saltos de uma vez)   ├─► ILEGIVEL
                           ├─► REJEITADO  (scan suspeito)                                └─► FALHOU
                           └─► FALHOU     (falha definitiva ainda na quarentena)
```

- `EM_QUARENTENA → FALHOU` foi a **única transição adicionada** neste épico: sem ela, uma falha definitiva
  durante a verificação deixaria o documento preso em quarentena.
- **Segurança:** o documento só chega à leitura depois do scan. Se a `storageKey` ainda começa com
  `quarantine/`, o worker escaneia **mesmo que o status já tenha avançado**.
- `REJEITADO` nunca é processado, nem por um job atrasado.
- O estado do cadastro só muda para `CORRECAO_NECESSARIA` quando o documento é ilegível **e** o cadastro está em
  `PROCESSANDO` (transição permitida ao sistema). Nunca avança para `APROVADO`.

## 4. Redis e BullMQ

- Fila `documentos`, job `processar-documento`, dados: `{ documentoId, versao, requestId? }`.
- `REDIS_URL` define a conexão. **API e worker usam perfis diferentes** (`redis.config.ts`):
  - API (produtor): falha rápido (`enableOfflineQueue: false`). Se o Redis cair, o upload não trava.
  - Worker (consumidor): `maxRetriesPerRequest: null` (exigência do BullMQ) e reconexão com espera crescente
    até 5 s.
- Cada processo abre as próprias conexões e as fecha no encerramento. Erros de conexão são registrados só
  pelo **código** (`ECONNREFUSED`...), nunca com host, usuário ou senha.
- Sem `REDIS_URL`: a API sobe normalmente e o upload continua salvando o documento (ele fica pendente).
  O worker se recusa a iniciar.
- Em produção o Redis precisa de senha e de `maxmemory-policy noeviction` (exigência do BullMQ), e é recomendado
  `appendonly yes` (os jobs sobrevivem a um reinício). Ele deve escutar só em `127.0.0.1`.

## 5. Configuração

| Variável | Padrão | Uso |
|---|---|---|
| `REDIS_URL` | — | conexão da fila (`redis://:senha@127.0.0.1:6379`) |
| `DOCUMENTOS_WORKER_CONCURRENCY` | `2` (1 a 8) | documentos simultâneos por worker |
| `DOCUMENTO_OCR_TIMEOUT_MS` | `60000` | limite de cada etapa de leitura/OCR |
| `DOCUMENTO_OCR_MAX_TENTATIVAS` | `3` | tentativas do job na fila |
| `CLOUDINARY_*` | — | armazenamento privado (sem elas, só as rotas de documento respondem 503) |

O worker lê o **mesmo** `.env.backend` da API. Em produção isso inclui as variáveis que a API já exige
(`UNSUBSCRIBE_SECRET`, `JWT_SECRET`...).

## 6. Idempotência (em camadas, sem depender só do BullMQ)

1. **jobId determinístico** `documento:{documentoId}:v{versao}`: o mesmo documento e versão não geram dois jobs;
   versões diferentes geram jobs diferentes. (O BullMQ só aceita `:` quando o id tem exatamente 3 partes, o que
   vale para este formato; há teste com a validação real da biblioteca.)
2. **Restrições únicas no PostgreSQL:** `ProcessamentoDocumento.documentoId`, `.jobId`,
   `(processamentoId, numeroPagina)`, `AnaliseDocumento.documentoId` e `(empresaId, tipo, versao)`.
3. **`upsert` e substituição:** análise e páginas são regravadas com os mesmos dados, nunca acumuladas.
4. **Gravação condicional:** a transição final é `UPDATE ... WHERE id AND versao AND atual AND status = EXTRAINDO_TEXTO`.
   Só uma execução consegue; as outras veem 0 linhas e descartam o resultado.
5. **Job já concluído** (`LIDO`, `ILEGIVEL`, `REJEITADO`, `FALHOU`) é ignorado.

Resultado: reexecutar após falha, concorrência entre workers e jobs duplicados não duplicam análise, páginas
nem estados.

## 7. Versionamento

Um novo upload do mesmo tipo cria a versão seguinte e marca a anterior como não atual (o histórico é
preservado). O job de uma versão antiga é ignorado (`VERSAO_OBSOLETA`). Se a versão nova chega **durante** o
OCR da antiga, o resultado antigo é descartado na transação final. Dois uploads simultâneos nunca duplicam
versão: ou se serializam, ou o perdedor recebe 409.

## 8. Retentativas e timeout

**Uma única camada de retry: o BullMQ.** Os serviços de leitura/OCR não repetem por conta própria
(o `DocumentoRetryService` do Épico 07 não é usado aqui), para não multiplicar tentativas (3 x 3).

- `attempts = DOCUMENTO_OCR_MAX_TENTATIVAS` (3), `backoff` exponencial de 2000 ms (2 s, depois 4 s).
- **Temporária** (repete): armazenamento, timeout, OCR fora do ar, banco, Redis, qualquer erro não reconhecido.
- **Definitiva** (não repete, vira `UnrecoverableError`): hash divergente, PDF corrompido ou com senha, imagem
  inválida, arquivo ausente ou grande demais, arquivo rejeitado.
- **Ilegível não é erro:** é um resultado (`ILEGIVEL`), sem retry.
- Durante as tentativas o documento permanece em `EXTRAINDO_TEXTO`; só ao esgotar (ou em falha definitiva)
  vai para `FALHOU`. Cada tentativa é registrada em `ProcessamentoDocumento.tentativas`.
- **Timeout:** `DOCUMENTO_OCR_TIMEOUT_MS` vale por etapa (extração de texto, e renderizar+OCR de cada página).
  Limitação: o timeout abandona a espera, mas não cancela o Tesseract, que termina e se encerra sozinho.

## 9. Concorrência, memória e encerramento

- `concurrency = DOCUMENTOS_WORKER_CONCURRENCY` (padrão 2): renderizar PDF (canvas) e OCR consomem centenas de MB.
- Cada documento é lido por inteiro (PDF.js e Sharp exigem), mas o download é feito em partes e **interrompido
  acima de 10 MB**. As páginas são processadas **uma por vez**.
- `lockDuration` = o maior entre 60 s e o dobro do timeout, para uma etapa lenta não ser tomada por job travado.
  Job travado volta para a fila **uma vez** (`maxStalledCount: 1`); a reexecução é segura.
- **Encerramento (SIGTERM):** o worker para de pegar jobs e espera os em andamento por até 90 s; depois força. Quem
  supervisiona o processo (systemd, Docker) deve dar mais que isso antes de matá-lo (ex.: `TimeoutStopSec=120s`).

## 10. Persistência transacional

Nada pesado roda dentro de transação: download, OCR e renderização acontecem **antes**. A transação final
(`persistirResultado`) faz, tudo ou nada: transição de estado condicional, `AnaliseDocumento` (provedor,
confiança geral e por página), `PaginaProcessamentoDocumento` (origem, texto, confiança), conclusão do
processamento e, se ilegível, o cadastro e a auditoria. Se qualquer passo falhar, nada fica gravado e a nova
tentativa refaz o trabalho.

Confiança: por página só existe para páginas lidas por OCR; a **geral é a média dessas páginas** e fica `null` quando
não houve OCR. O domínio não define confiança para texto nativo, então nenhum valor é inventado.

## 11. Segurança e limitações conhecidas

- O worker usa o `DOCUMENT_SCANNER`. Hoje é o `ScannerBasicoProvider`, que **só recusa PDFs com JavaScript, ações
  de execução ou arquivos embutidos**. Não é antivírus (nomes codificados em hexa escapam). Trocar o provider
  em `DocumentosProcessamentoModule` quando houver antivírus real (pendência do Épico 06).
- O arquivo é lido dentro do servidor (`baixar`); nenhuma URL pública é gerada.
- Upload que falha depois do envio à quarentena deixa um arquivo órfão em `quarantine/` (o port não tem exclusão).
- O Tesseract.js baixa o idioma de um CDN na primeira execução (dependência externa em produção).
- O download real do Cloudinary e o OCR real não são cobertos por testes automatizados (exigem rede e credenciais).
- O texto extraído fica em `PaginaProcessamentoDocumento.texto`: é dado do documento e deve ser tratado como tal.

## 12. Monitoramento

O worker escreve uma linha JSON por evento (`job_concluido`, `job_vai_repetir`, `job_falhou_definitivamente`,
`job_travado`, `redis_erro`...) com `jobId`, `documentoId`, `versao`, `tentativa`, `maxTentativas`, `requestId`,
`tipoFalha` e um `codigo` seguro. **Nunca** registra texto do documento, mensagem crua de erro, URL ou
credencial. O `requestId` do upload acompanha o job até o log do worker.

```bash
npm run documentos:falhas                           # falhas que não serão mais repetidas
npm run documentos:falhas -- --todas --limite=100   # inclui as que ainda vão repetir
```

Os jobs falhos também ficam no Redis por 7 dias (`removeOnFail`); os concluídos saem após 1 hora.

## 13. Endpoint de status

`GET /api/v1/mpe/documentos/:id/processamento` (autenticado; MPE só do próprio documento; ADMIN e GESTOR de qualquer
empresa; sessão limitada do cadastro permitida).

```json
{
  "documentoId": "cm...",
  "tipo": "CARTAO_CNPJ",
  "versao": 2,
  "atual": true,
  "status": "EXTRAINDO_TEXTO",
  "iniciadoEm": "2026-10-30T12:00:00.000Z",
  "concluidoEm": null,
  "mensagemErro": null
}
```

- `status` é o `StatusDocumento`; `atual: false` indica que já existe versão mais nova.
- `mensagemErro` aparece só quando o documento terminou mal ou precisa de ação (`FALHOU`, `ILEGIVEL`,
  `REJEITADO`) e vem de um **mapa fixo**; códigos desconhecidos viram uma mensagem genérica.
- Nada do BullMQ, nem `jobId`, tentativas, `storageKey` ou hash.
- Erros: 401 sem login, 403 documento de outra empresa (ou inexistente, para MPE), 404 para ADMIN/GESTOR.

O upload (`POST .../documentos/:tipo`) responde **202** com `documentoId`, `tipo`, `versao` e `status`. O frontend
consulta o endpoint acima (polling) até `LIDO`, `ILEGIVEL`, `REJEITADO` ou `FALHOU`.

## 14. Recuperação de jobs (operação)

| Situação | O que acontece | O que fazer |
|---|---|---|
| Redis fora do ar no upload | documento salvo, `enfileiradoEm` nulo | nada: o reenfileirador (a cada 30 s, no worker) publica quando o Redis voltar |
| Redis perdeu a fila (reinício sem disco) | documentos ficam parados em `EM_QUARENTENA` | `UPDATE "ProcessamentoDocumento" SET "enfileiradoEm" = NULL WHERE "concluidoEm" IS NULL;` e o reenfileirador republica (idempotente) |
| Worker caiu no meio de um job | job travado volta para a fila uma vez | nada; se travar de novo, o documento é fechado como `FALHOU` (`JOB_TRAVADO`) |
| Documento em `FALHOU` | não é repetido sozinho | corrigir a causa (`npm run documentos:falhas`) e pedir novo envio do documento |
| Worker não inicia | sem `REDIS_URL` | definir a variável no ambiente do worker |

## 15. Configuração local

```bash
# 1) Redis (opcional para desenvolver; obrigatório para o worker)
docker run -d --name atlas-redis-dev -p 6379:6379 redis:7-alpine

# 2) backend/.env:  REDIS_URL=redis://localhost:6379

# 3) API e worker, em terminais separados
npm run start:dev
npm run start:worker:dev
```

## 16. Testes

| O quê | Como | Observação |
|---|---|---|
| Unitários e de controller | `npm test` | sem infraestrutura; usam fakes |
| BullMQ real (retry com backoff, concorrência, jobId duplicado, falha definitiva) | `REDIS_TEST_URL=... npm test -- atl-0805-0806` | pulado sem a variável |
| Persistência real (transação, rollback, restrições únicas, concorrência) | `DATABASE_TEST_URL=... npm test -- atl-0807` | pulado sem a variável; **apaga os dados** e recusa host não local |
| Pipeline com PDF.js, canvas e sharp reais | `npm run test:smoke:documentos` | fora do jest (o jest transpila `import()` para `require()` e não carrega o PDF.js); o build de produção funciona |

Banco local descartável (**nunca** o Supabase):

```bash
docker run -d --name atlas-pg-teste -p 5433:5432 -e POSTGRES_PASSWORD=teste -e POSTGRES_DB=atlas_teste postgres:17-alpine
export DIRECT_URL=postgresql://postgres:teste@127.0.0.1:5433/atlas_teste   # o prisma.config.ts lê o .env: sobrescreva
npx prisma migrate diff --from-empty --to-schema prisma/schema.prisma --script > schema-teste.sql
npx prisma db execute --file schema-teste.sql
DATABASE_TEST_URL=$DIRECT_URL npm test -- atl-0807
```

Não use `prisma migrate deploy` num banco vazio: a migration antiga `20261028120000_add_conta_empresa_chamados_planos`
tem trechos soltos de tabelas removidas e falha com erro de sintaxe (não afeta o Supabase, onde já consta como
aplicada). A migration deste épico é só `CREATE` (`20261030120000_add_processamento_documento`).

### Cenários E2E do épico e onde são cobertos

| # | Cenário | Teste |
|---|---|---|
| 1 | Upload gera job | `receber-documento.use-case.spec`, `atl-0807` (recebimento) |
| 2 | Upload não aguarda OCR | `receber-documento.use-case.spec` (não lê nem faz OCR), controller (202) |
| 3 | PDF digital sem OCR | `processar-documento.use-case.spec`, `atl-0807`, smoke |
| 4 | PDF escaneado: renderização e OCR | `processar-documento.use-case.spec`, `atl-0807`, smoke |
| 5 | Imagem: preparação e OCR | `processar-documento.use-case.spec`, smoke |
| 6 | Confiança persistida | `atl-0807` (JSON por página e média geral) |
| 7 | Documento ilegível | `processar-documento.use-case.spec`, `atl-0807` (cadastro e auditoria) |
| 8 | Job duplicado não duplica | `processar-documento.use-case.spec`, `atl-0807`, `atl-0805-0806` |
| 9 | Falha temporária repete | `processar-documento.use-case.spec`, `atl-0805-0806` (backoff real) |
| 10 | Falha definitiva encerra | `processar-documento.use-case.spec`, `atl-0805-0806`, `atl-0807` |
| 11 | Versão antiga ignorada | `processar-documento.use-case.spec`, `atl-0807` |
| 12 | Rejeitado não é processado | `processar-documento.use-case.spec`, `atl-0807`, smoke |
| 13 | Usuário não autorizado não consulta | `atl-0809.status-http` |
| 14 | Usuário autorizado consulta | `atl-0809.status-http` |

## 17. Implantação

**A implantação em produção ainda não está automatizada** (fica para um PR à parte, com quem opera o servidor).
Até lá, ao fazer merge na `main` a API passa a aceitar uploads e a registrar os documentos, mas **ninguém consome a fila**:
os documentos ficam em `EM_QUARENTENA` (nada se perde; são processados quando o worker for ligado).

Para ativar em produção é preciso:

1. Aplicar a migration do épico no Supabase: `npx prisma migrate deploy` (usa `DIRECT_URL`). É aditiva (só `CREATE`).
2. Subir um Redis com senha, `noeviction` e `appendonly`, escutando só em `127.0.0.1`.
3. Definir `REDIS_URL` no ambiente da API e do worker.
4. Manter o worker (`node dist/src/worker.js`) em execução como serviço, com tempo de parada maior que 90 s.
