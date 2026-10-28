# Serviço de dados (FastAPI)

Mede a **despesa efetivamente paga** a micro e pequenas empresas (MPEs) pelas prefeituras do Ceará.
Fluxo único: **ingestão → limpeza → banco → API (análises, gráficos e KPIs)**.

| Etapa | Onde | Documentação |
|---|---|---|
| Ingestão (SIM/TCE-CE + OpenCNPJ) | `app/ingestion` | `app/ingestion/README.md` |
| Limpeza, validação e gravação | `app/limpeza`, `app/service/fluxo_ingestao.py` | `app/limpeza/README.md` |
| Banco (tabelas, views, migrações, consultas) | `app/models`, `app/database` | `app/database/README.md` |
| Análises (DataFrames) | `app/analise/analise.py` | abaixo |
| Gráficos (plotly) | `app/graficos/grafico.py` | abaixo |
| KPIs | `app/kpis/kpis.py` | abaixo |
| Rotas | `app/routes/` (um módulo por assunto) | abaixo e `/docs` |

Análises, gráficos e KPIs **só leem do banco**: a `vw_fato_despesa` (uma linha por pagamento líquido)
é a fonte única, então todas as telas mostram o mesmo número.

## Rodar localmente

```bash
cd dados
cp .env.example .env                    # DADOS_DATABASE_URL (banco próprio deste serviço)
.venv/bin/python -m app.database.migrar # tabelas, views e referências
.venv/bin/uvicorn app.main:app --reload --port 8000
```

Carga de um mês real: `POST /ingestao?codigo_municipio=004&data_inicio=20250101&data_fim=20250131`
(ou `python -m app.limpeza.dependencias 004 2025 1`). Documentação interativa em `http://localhost:8000/docs`.

## Filtros (todas as rotas)

Aplicados no SQL com parâmetros vinculados. O período vale para a **data do pagamento**.

| Parâmetro | Exemplo |
|---|---|
| `municipio_codigo` | `004` (código do TCE, não o IBGE) |
| `ano_inicio`, `ano_fim` | `2025` ou `20250131` |
| `exercicio` | `2025` (ano do orçamento do empenho) |
| `elemento`, `orgao`, `porte` | repetíveis: `?elemento=30&elemento=39` |

Recorte sem despesa responde `404` com mensagem clara. O cache em memória (`DADOS_CACHE_TTL_SEGUNDOS`)
é limpo sozinho depois de cada carga; `POST /recarregar` limpa na hora.

## Rotas

A documentação completa (o que cada rota faz, colunas, parâmetros, erros e convenções) está no **`/docs`**
(Swagger) e em `/openapi.json`, organizada em seções. O front deve começar por ela.

| Módulo | Rotas | Seções no /docs |
|---|---|---|
| `routes/kpis.py` | `GET /kpis`, `GET /kpis/{chave}` | KPIs |
| `routes/analises.py` | `GET /analise/catalogo`, `GET /analise`, `GET /analise/{nome}` (uma rota por análise) | Análises · Panorama, Órgãos, Tempo, Execução e prazos, Fornecedores, Origem geográfica, Qualidade |
| `routes/graficos.py` | `GET /graficos` (catálogo), `GET /graficos/{nome}` (uma rota por gráfico) | Gráficos · Porte e MPE, Natureza, Evolução no tempo, Órgãos, Fornecedores, Origem, Execução e prazos |
| `routes/referencias.py` | `GET /municipios`, `GET /referencias/naturezas`, `GET /referencias/portes`, `POST /recarregar` | Referências, Admin |
| `routes/ingestao_router.py` | `POST /ingestao` | Ingestão |
| `routes/comum.py` | filtros, cache, erros e o texto do /docs | (não tem rotas) |

As análises e os gráficos se documentam sozinhos: `INFO` e `GLOSSARIO` em `analise/analise.py` (um teste confere se as colunas
documentadas são as devolvidas) e `GRUPOS` em `graficos/grafico.py`. Ao criar uma análise ou gráfico novo, registre-os ali.
Rotas antigas (`/graficos_coluna`, `/graficos_pizza`, `/graficos_valor_por_natureza`, `/analise/mpe-anual`) continuam, fora do /docs.

## Regras que valem para tudo

O porte é o **cadastro atual** do OpenCNPJ, e não o da data do pagamento (toda tela exibe essa ressalva);
consulta sem sucesso é "NÃO INFORMADO", nunca presumida; valores em `Decimal` na limpeza e `NUMERIC(15,2)`
no banco. As regras RN-01 a RN-10 estão em `app/limpeza/README.md`.

## Testes

`requirements-dev.txt` traz o pytest. Detalhes (banco de teste, teste de rede, snapshot dos gráficos) em
`app/database/README.md`.

```bash
.venv/bin/python -m pytest tests -q   # sem TEST_DATABASE_URL roda só os testes da limpeza
```
