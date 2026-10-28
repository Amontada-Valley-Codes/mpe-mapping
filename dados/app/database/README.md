# Banco de dados do serviço de dados

Fluxo da nova ingestão: **ingestão → limpeza → banco → análise, gráficos e KPIs**.
A limpeza grava os dados já limpos com `salvar_despesas_no_banco`; análise,
gráficos e KPIs só leem do banco, pela `vw_fato_despesa` e pelos agregados
(`app/database/consultas.py`).

As tabelas legadas (`itens_licitacao`, `dotacoes`) continuam no banco, mas nada mais escreve nem lê
nelas (a limpeza, `salvar_no_banco` e `get_db.py` foram removidos). Antes de dar `DROP`, faça backup
(`deploy/banco-dados`) e remova os modelos de `model.py` na mesma migração.

## Comandos

Sempre a partir de `dados/`:

```bash
.venv/bin/python -m app.database.migrar                 # aplica as migrações (upgrade head)
.venv/bin/python -m app.database.migrar current         # revisão atual do banco
.venv/bin/python -m app.database.migrar downgrade -1    # desfaz a última
.venv/bin/python -m app.database.migrar revision -m "descrição" --autogenerate
.venv/bin/python -m app.database.referencias            # reaplica municípios/naturezas/portes
.venv/bin/python -m app.database.views                  # REFRESH dos agregados
```

- As tabelas **não** são mais criadas por `create_all`: rode as migrações. O deploy
  (`deploy/remote-deploy.sh`) roda `migrar upgrade head` antes de reiniciar os serviços.
- A migração `0001` serve tanto para banco vazio quanto para o banco atual (criado pelo
  `create_all` antigo): ela só cria o que não existe. Não é preciso `stamp`.
- As migrações ficam em `app/database/migracoes`, porque o deploy copia só `dados/app`.

## Tabelas

```mermaid
erDiagram
    empresas ||--o{ empenhos : cnpj
    orgaos ||--o{ unidades_orcamentarias : "município+exercício+órgão"
    unidades_orcamentarias ||--o{ empenhos : "município+exercício+órgão+unidade"
    empenhos ||--o{ pagamentos : id_empenho
    pagamentos ||..o{ estornos : "id_pagamento (sem FK)"
    ref_naturezas ||..o{ empenhos : elemento
    ref_municipios ||..o{ empenhos : codigo_municipio
```

| Tabela | Chave | Conteúdo |
|---|---|---|
| `empresas` | `cnpj` | Cadastro OpenCNPJ limpo: porte, `classificacao_mpe`, MEI/Simples, CNAE, município/UF, `codigo_ibge`, `status_consulta`. |
| `orgaos` | município + exercício + órgão | `nome_orgao`, `codigo_tipo_unidade`. |
| `unidades_orcamentarias` | município + exercício + órgão + unidade | `nome_unidade`. |
| `empenhos` | `id_empenho` (SHA-1 da chave de 6 campos) | Credor (`cnpj`), natureza (8 dígitos) e `elemento`, `valor_empenhado`, datas, órgão/unidade, função/fonte. |
| `pagamentos` | `id_pagamento` (SHA-1 da chave de 8 campos) | `id_empenho`, `data_nota_pagamento`, `valor_pago`, `estornado`, `data_referencia_doc`. |
| `estornos` | `id_estorno` | `id_pagamento`, data e justificativa. Sem FK: o estorno pode vir em outro mês que o pagamento. |
| `pendencias_cadastrais` | `cnpj` | Consultas ao OpenCNPJ sem sucesso. Sai da tabela quando a empresa volta com `sucesso`. |
| `relatorios_limpeza` | `id` | Um relatório por execução da limpeza (aprovado ou não): totais, órfãos, divergências e o JSON completo. |
| `controle_ingestao` | município + ano + mês | Status do mês e, agora, `quantidade_empenhos/pagamentos/estornos` e `valor_pago_liquido`. |
| `ref_municipios`, `ref_naturezas`, `ref_portes` | código | Referências carregadas pelas migrações (`referencias.py`). |

Convenções: valores em `NUMERIC(15,2)` (envie `Decimal`); `exercicio_orcamento` é o
ano (`2025`, não `202500`); `data_referencia_doc` é o mês consultado no SIM (`AAAAMM`);
códigos são texto com zeros à esquerda.

Regras que o banco garante (CHECK/FK): valores ≥ 0; natureza com 8 dígitos e
`elemento = natureza[4:6]`; referência com 6 dígitos; todo pagamento tem empenho, todo
empenho tem empresa e unidade, toda unidade tem órgão.

## Contrato com a limpeza

```python
from app.database.loader import registrar_relatorio_limpeza, salvar_despesas_no_banco

salvar_despesas_no_banco(
    {
        "empresas": [...], "orgaos": [...], "unidades_orcamentarias": [...],
        "empenhos": [...], "pagamentos": [...], "estornos": [...],
        "pendencias_cadastrais": [...],
    },
    controle={"codigo_municipio": "004", "ano": 2025, "mes": 1, "status": "concluido"},
    relatorio=relatorio_da_validacao,   # opcional; gravado como aprovado
    atualizar_views=False,              # True para dar REFRESH nos agregados no fim
)

# Mês reprovado na validação: não grava dados, só o relatório.
registrar_relatorio_limpeza(relatorio, codigo_municipio="004", ano=2025, mes=1, aprovado=False)
```

- Cada dict tem **só colunas da tabela**; coluna desconhecida, obrigatória vazia ou chave
  repetida com conteúdo diferente gera `ValueError` antes de gravar.
- Tudo numa transação, na ordem das FKs. Qualquer erro desfaz o mês inteiro.
- **Reprocessamento:** os pagamentos e estornos das referências do lote (e do mês do
  controle) são apagados e regravados, então o que sumiu na coleta nova sai do banco.
  Empenhos, empresas e cadastros só são inseridos/atualizados, porque outros meses os usam.
- Rodar o mesmo mês duas vezes deixa o banco igual.
- `controle` exige `iniciar_controle` antes (como no fluxo atual). `valor_pago_liquido`
  do controle = soma de `valor_pago` dos pagamentos não estornados do lote.

## Views

**`vw_fato_despesa`**: uma linha por pagamento **não estornado**, com empenho, empresa,
órgão, unidade, natureza e município. Colunas calculadas: `ano_pagamento`,
`mes_pagamento`, `prazo_pagamento_dias`, `restos_a_pagar` (pago em ano posterior ao
exercício), `categoria_despesa` (`OUTRA` fora das 7 naturezas), `porte` e
`classificacao_mpe` (`NÃO INFORMADO` sem cadastro), `origem` (`LOCAL`, `CEARÁ`,
`OUTRA UF`, `NÃO INFORMADO`) e `cnae_divisao`.

**Agregados materializados** (atualize depois das cargas com `atualizar_agregados()`):

- `mv_despesa_mensal`: município, exercício, ano/mês do pagamento, órgão, elemento,
  categoria, porte, classificação e origem → valor pago e quantidades.
- `mv_fornecedor_ano`: CNPJ, município e ano → valor, pagamentos, meses com pagamento,
  primeiro e último pagamento.

## Consultas (`consultas.py`)

```python
from app.database.consultas import FiltroDespesa, get_fato_despesa, resumir_despesa

filtro = FiltroDespesa(municipio="004", data_inicio="2025-01-01", data_fim="2025-12-31",
                       elementos=["30", "39"], classificacoes=["MPE"])
fato = get_fato_despesa(filtro)                                  # linhas da view
por_natureza = resumir_despesa(["categoria_despesa", "classificacao_mpe"], filtro)  # GROUP BY no banco
```

| Função | Fonte | Uso |
|---|---|---|
| `get_fato_despesa(filtro, colunas)` | `vw_fato_despesa` | Linhas para análises detalhadas. |
| `resumir_despesa(por, filtro)` | `vw_fato_despesa` | Agrupa no Postgres (valor, pagamentos, empenhos, fornecedores). Dimensões em `DIMENSOES`. |
| `get_despesa_mensal(filtro, por)` | `mv_despesa_mensal` | Séries mensais rápidas; o período é arredondado para meses. |
| `get_fornecedores_ano(filtro)` | `mv_fornecedor_ano` | Concentração, recorrência, novos fornecedores. |
| `resumir_pagamentos(por, filtro, estornado)` | tabelas | Como `resumir_despesa`, mas lê direto `pagamentos` + `empenhos`: serve para os estornados e para a função de governo, que a view não tem. |
| `existe_despesa(filtro)` | `vw_fato_despesa` | Há pagamento no recorte? (as rotas respondem 404 sem calcular nada). |
| `get_orgaos`, `get_empresas` | tabelas | Cadastros. |
| `get_pendencias_cadastrais`, `get_controle_ingestao`, `get_ultimos_relatorios` | tabelas | Diagnóstico de qualidade. |

Filtros: datas valem para a **data do pagamento** (fim inclusivo); listas vazias não filtram.

## Onde fica o banco e permissões

O banco do serviço de dados roda em Docker no servidor, com backup automático diário:
ver `deploy/banco-dados/README.md`. Lá os usuários `mpe_pipeline` (escrita, migrações) e
`mpe_leitura` (só leitura) já são criados na primeira subida.

Em outro Postgres (ex.: Supabase), `sql/permissoes.sql` cria os mesmos dois usuários.
Com `DADOS_DATABASE_URL_LEITURA` definida, `consultas.py` usa o usuário de leitura.

Para testar local com o mesmo banco do servidor: `bash deploy/banco-dados/banco.sh preparar`
e `subir` (cria `banco-dados/` na raiz do repositório, ignorada pelo git).

## Testes

```bash
cd dados && .venv/bin/pip install -r requirements-dev.txt
.venv/bin/python -m pytest tests -q                          # sem banco: roda só a limpeza (os de banco são pulados)
TEST_DATABASE_URL=postgresql://usuario:senha@localhost:5432/mpe_teste .venv/bin/python -m pytest tests -q   # tudo
```

`TEST_DATABASE_URL` precisa apontar para um Postgres **descartável**: o schema `public` é apagado.
Nunca use o banco do dia a dia. Um Postgres de teste em Docker, na porta 5544:

```bash
docker run -d --rm --name mpe-teste-pg -e POSTGRES_USER=teste -e POSTGRES_PASSWORD=teste -e POSTGRES_DB=mpe_teste -p 127.0.0.1:5544:5432 postgres:17
```

`tests/test_regressao_acarau.py` coleta Acaraú/2025 ao vivo (uns 2 minutos) e confere com o README da
ingestão; só roda com `RODAR_REDE=1`. O contrato dos gráficos fica em `tests/snapshots/graficos.json`
(`ATUALIZAR_SNAPSHOTS=1` regrava, quando a mudança for de propósito).
