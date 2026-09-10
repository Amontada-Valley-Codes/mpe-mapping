# Pipeline de Limpeza — Licitações, Dotações e Empresas

Módulo responsável por limpar, validar e preparar os dados de licitações
públicas (vindos da API do TCE-CE e do OpenCNPJ) para persistência no
Supabase.

## O que esse módulo faz

Recebe os dados brutos da ingestão (`ingestion/ingestao.py`) — itens de
licitação, dotações orçamentárias e empresas — e aplica limpeza,
validação e classificação em cada um, gerando dados prontos para o banco.

## Estrutura

```
dados/limpeza/
├── analise_ingestao.py   # define campos úteis/descartáveis por dataset
├── limpar_itens.py       # limpa itens de licitação
├── limpar_dotacoes.py    # limpa dotações + classifica as 7 despesas principais
├── limpar_empresas.py    # limpa empresas + classifica MPE / OUTROS / NÃO INFORMADO
├── relacionamentos.py    # valida vínculos entre itens, dotações e empresas
├── preparar_banco.py     # monta os registros finais para o Supabase
├── validar_final.py      # gera o relatório de validação final
└── dependencias.py       # orquestrador: roda tudo em sequência
```

## Como rodar

A partir da pasta `dados/`:

```bash
python -m limpeza.dependencias
```

Isso busca os dados reais da ingestão, roda os 7 passos de limpeza em
sequência, e imprime um relatório final com contagens, classificações,
valores totais e o veredito de pronto (ou não) para persistência.

Cada arquivo também pode ser testado isoladamente, com dados de exemplo:

```bash
python -m limpeza.limpar_itens
python -m limpeza.limpar_dotacoes
python -m limpeza.limpar_empresas
python -m limpeza.relacionamentos
python -m limpeza.preparar_banco
python -m limpeza.validar_final
```

## Regras de limpeza aplicadas

**Itens**: padroniza número da licitação (remove pontos/espaços), trata
descrição, valida quantidade e valores, converte datas, valida CNPJ do
vencedor (dígito verificador), remove inválidos/duplicados.

**Dotações**: padroniza código de despesa, trata valores, valida
exercício orçamentário, classifica nas 7 despesas principais (a partir
do elemento de despesa), remove duplicatas exatas — sem descartar
dotações legítimas que compartilham licitação + elemento de despesa.

**Empresas**: padroniza CNPJ, razão social, situação cadastral,
UF, porte empresarial. Classifica em `MPE` / `OUTROS` / `NÃO INFORMADO`.

**Relacionamentos**: confere Licitação↔Item, Item↔Empresa vencedora,
Item↔Dotação, sinalizando registros órfãos sem descartar.

**Validação final**: confere contagens antes/depois, quantidade de
empresas, distribuição MPE, itens por ano, valores totais, distribuição
das 7 despesas, e garante que nenhuma tabela ultrapasse 7% de dados em
branco.

## Campos descartados (e por quê)

Ver `analise_ingestao.py` para a lista completa e o motivo de cada
campo descartado. Regra geral: só foram mantidos os campos necessários
para os indicadores pedidos — dados de endereço, sócios, detalhamento
orçamentário interno (órgão/função/subfunção/programa/fonte) e outras
atividades econômicas secundárias das empresas foram descartados por
não terem valor analítico para os indicadores atuais.