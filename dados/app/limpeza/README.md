# Limpeza da nova ingestão (despesa paga a MPEs)

Recebe o retorno de `buscar_dados` (TCE-CE + OpenCNPJ), valida, concilia e **grava no banco**.
A limpeza não devolve dados para a análise: análise, gráficos e KPIs só leem do banco
(`vw_fato_despesa`). Fluxo único: **ingestão → limpeza → banco → API**.

```
dependencias.py       orquestrador: limpar() (puro) e executar_pipeline() (limpa, valida, grava)
limpar_despesas.py    chaves e IDs, órgãos, unidades, empenhos, pagamentos, estornos, relacionamentos
limpar_empresas.py    cadastro OpenCNPJ: porte, MPE, MEI, IBGE, pendências
validar_final.py      relatório de validação e critérios de bloqueio
limpar_itens.py       LEGADO (itens de licitação). Só resta porque limpar_pncp.py usa tratar_valor e validar_cnpj
```

## Como rodar

Um mês real, ponta a ponta (precisa do banco migrado e de rede). A partir de `dados/`:

```bash
.venv/bin/python -m app.limpeza.dependencias 004 2025 1     # município, ano, mês
```

Pelo serviço: `POST /ingestao?codigo_municipio=004&data_inicio=20250101&data_fim=20250131`
(`app/service/fluxo_ingestao.py`). Depois de cada carga o fluxo atualiza os agregados do banco
e limpa o cache da API. Mês já concluído é ignorado; para refazer, `forcar_reprocessamento=True`.

Em código, sem banco: `limpar(dados_brutos)` devolve `(dados_limpos, relatorio)`.
Com banco: `executar_pipeline(dados_brutos, controle={...})` devolve só
`{"status", "relatorio", "gravado": {tabela: n} | None}`.

## Regras de negócio

| ID | Regra |
|---|---|
| RN-01 | Valor oficial = `valor_nota_pagamento` como `Decimal` (via `str`). Estornado sai uma única vez. `valor_empenhado` não é valor pago; `valor_empenhado_a_pagar` nunca é usado. Valor negativo, não finito ou com fração de centavo é rejeitado com motivo. |
| RN-02 | Porte: ME, EPP, DEMAIS ou NÃO INFORMADO (por texto, ex. "Microempresa (ME)", ou código, "01" ME, "03" EPP, "05" Demais). MPE = ME + EPP + MEI (quando o cadastro indica). Consulta sem sucesso nunca é classificada: fica NÃO INFORMADO e vira pendência. Nome empresarial com "ME" não define porte. |
| RN-03 | Natureza: elemento = `codigo_elemento_despesa[4:6]`. As 7: 30, 32, 35, 39, 40, 51, 52 (`app/database/referencias.py`, constante única, também enviada à ingestão). Elemento fora delas é mantido e aparece como "OUTRA" na view; o relatório conta quantos. |
| RN-04 | O painel filtra pela data do pagamento; o exercício do orçamento é filtro alternativo. |
| RN-05 | A Câmara já vem excluída pela ingestão; a limpeza não repete o corte. |
| RN-06 | O porte é o cadastro atual, não o histórico da data do pagamento. |
| RN-07 | Vínculos só por chave composta (6 campos no empenho, 8 no pagamento). Nunca por posição. |
| RN-08 | Só credores CNPJ (totais não são comparáveis ao portal, que inclui pessoas físicas). |
| RN-09 | Análise, gráficos e KPIs só leem do banco. |
| RN-10 | Só grava mês aprovado (`pronto_para_persistencia`), numa transação: o mês entra inteiro ou não entra. |

## Chaves e IDs

```
empenho   = (município, exercício, órgão, unidade, data de emissão, número)         id_empenho   = SHA-1 da chave
pagamento = chave do empenho + (subempenho, nota de pagamento)                       id_pagamento = SHA-1 da chave
estorno   = chave do pagamento (nomes numero_nota_empenho / numero_sub_empenho_nota_pagamento) + data   id_estorno = SHA-1
```

A chave é normalizada antes do hash: exercício do SIM (`202500`) vira o ano (`2025`), a data de
emissão vira `AAAA-MM-DD` e as pontas dos textos são aparadas (a unidade vem como `"01  "`).
O mesmo documento sempre gera o mesmo ID, e é isso que torna a carga idempotente.

Mesma chave repetida com o mesmo conteúdo relevante conta uma vez (guarda a menor referência).
Mesma chave com conteúdo diferente é **conflito** e bloqueia o mês.

## Estornos

`estado_de_estornado` (0 mantido, 1 estornado) vira a coluna `pagamentos.estornado`; a
`vw_fato_despesa` exclui esses pagamentos, e nada é subtraído de novo. Os estornos são
relacionados aos pagamentos pela chave de 8 campos. Divergências vão para o relatório, nunca
são resolvidas em silêncio:

- `estornado_sem_estorno`: estado 1 e nenhum documento de estorno;
- `estorno_com_pagamento_nao_estornado`: documento de estorno, mas o estado do pagamento é 0;
- `estorno_sem_pagamento`: estorno cujo pagamento não veio nesta coleta (o estorno pode chegar em outro mês).

## Relatório e bloqueios

`validar_final.gerar_relatorio` devolve um dict serializável em JSON (é o que vai para a tabela
`relatorios_limpeza`, que guarda um registro por execução, inclusive os reprovados): total
empenhado, pago bruto, estornado e líquido; valor e quantidade por natureza e por porte;
% em branco por coleção; órfãos; divergências de estorno; descartes por motivo; pendências cadastrais.

**Bloqueiam a gravação** (`pronto_para_persistencia = False`; só o relatório é gravado):
pagamento sem empenho (órfão), empenho sem empresa ou sem unidade orçamentária, unidade sem
órgão, e documento repetido com conteúdo conflitante. Divergência de estorno, descarte com motivo
e pendência cadastral são reportados, mas não bloqueiam.

## Do campo da ingestão à coluna do banco

| Tabela.coluna | Origem na ingestão | Regra |
|---|---|---|
| `empenhos.id_empenho` | chave de 6 campos | SHA-1 |
| `empenhos.codigo_municipio`, `codigo_orgao`, `codigo_unidade_orcamentaria`, `numero_empenho` | campos de mesmo nome | texto, sem espaços nas pontas (zeros à esquerda preservados) |
| `empenhos.exercicio_orcamento` | `exercicio_orcamento` (`202500`) | ano (`2025`) |
| `empenhos.data_emissao_empenho` | `data_emissao_empenho` | `date`; sem data não há chave |
| `empenhos.data_referencia_doc` | `data_referencia_doc` | `AAAAMM`; em repetição guarda a menor |
| `empenhos.cnpj` | `numero_documento_negociante` | 14 dígitos, sem máscara; inválido é descartado |
| `empenhos.nome_negociante` | `nome_negociante` | espaços repetidos removidos |
| `empenhos.codigo_natureza`, `elemento` | `codigo_elemento_despesa` | 8 dígitos; elemento = `[4:6]` |
| `empenhos.valor_empenhado` | `valor_empenhado` | `Decimal`, 2 casas |
| `empenhos.codigo_funcao`, `codigo_subfuncao`, `codigo_fonte` | campos de mesmo nome | texto ou nulo |
| `pagamentos.id_pagamento`, `id_empenho` | chaves de 8 e 6 campos | SHA-1 |
| `pagamentos.numero_sub_empenho`, `numero_nota_pagamento` | campos de mesmo nome | texto |
| `pagamentos.data_nota_pagamento` | `data_nota_pagamento` | `date` |
| `pagamentos.valor_pago` | `valor_nota_pagamento` | `Decimal`, 2 casas, ≥ 0 |
| `pagamentos.estornado` | `estado_de_estornado` | `1` = verdadeiro; outro valor que não 0/1 é descartado |
| `estornos.id_estorno`, `id_pagamento` | chave de 8 campos do estorno (+ data) | SHA-1 |
| `estornos.data_estorno_pagamento`, `justificativa` | `data_estorno_pagamento`, campo `*justific*` | `date`; texto ou nulo |
| `orgaos.*`, `unidades_orcamentarias.*` | cadastros de órgãos e unidades | chave com município + exercício + órgão (+ unidade); nomes sem espaços repetidos |
| `empresas.cnpj` | `cnpj` | 14 dígitos |
| `empresas.razao_social`, `nome_fantasia`, `situacao_cadastral` (maiúscula), `natureza_juridica`, `cnae_principal` | OpenCNPJ | só em consulta com sucesso |
| `empresas.porte_empresa` | `porte_empresa` | ME / EPP / DEMAIS / NÃO INFORMADO (RN-02) |
| `empresas.classificacao_mpe` | porte + `opcao_mei` | MPE / OUTROS / NÃO INFORMADO (RN-02) |
| `empresas.municipio`, `uf` | `municipio`, `uf` | texto sem espaços repetidos; UF com 2 letras |
| `empresas.codigo_ibge` | nome do município + UF | só municípios do Ceará, pelo `municipios.json` (sem acento); outro: nulo |
| `empresas.data_inicio_atividade`, `opcao_simples`, `opcao_mei` | OpenCNPJ (`S`/`N`) | `date`; booleano; vazio vira nulo |
| `empresas.status_consulta`, `erro_consulta`, `consultado_em` | campos de controle da ingestão | sempre gravados, também nas pendências |
| `pendencias_cadastrais.*` | empresas com `status_consulta` diferente de `sucesso` | sai da tabela quando a empresa volta com sucesso |

## Testes

`tests/test_limpeza.py` (sem banco) cobre chaves, valores, estornos, empresas e relatório;
`tests/test_pipeline_banco.py` (Postgres de teste) cobre a gravação ponta a ponta, o reprocessamento
e o rollback. Veja `app/database/README.md` para rodar.
