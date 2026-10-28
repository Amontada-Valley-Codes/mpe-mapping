# Limpeza de despesas municipais

Este módulo trata o retorno da nova ingestão do TCE-CE e do
OpenCNPJ: empenhos, pagamentos, estornos, órgãos, unidades
orçamentárias, empresas e pendências cadastrais.

O fluxo atual de ingestão não utiliza o PNCP.

## Fluxo

Ingestão → limpeza → validação → preparação → persistência.

Análise, gráficos e KPIs devem consultar o banco.
O pipeline público retorna somente relatório e contagens gravadas,
sem entregar os registros limpos para esses módulos.

## Entrada

O pipeline recebe um dicionário com sete listas de dicionários:

- empenhos
- pagamentos
- estornos
- orgaos
- unidades_orcamentarias
- empresas
- pendencias

Todas as chaves devem existir. Coleções sem registros devem ser
listas vazias. Ausência de coleção ou tipo incorreto gera erro claro.

Os parâmetros da consulta são recebidos separadamente:

- codigo_municipio
- ano_orcamento
- data_inicio
- data_fim
- elementos_despesa

A lista de elementos deve conter os sete códigos definidos em
constantes.ELEMENTOS_DESPESA.

Cada execução do pipeline corresponde a um município, um exercício
orçamentário e um mês de referência documental.

## Referências de tempo

As três informações abaixo são diferentes:

- exercicio_orcamento: ano do orçamento.
- data_referencia_doc: referência documental no formato AAAAMM.
- data_nota_pagamento: data efetiva informada no pagamento.

O orçamento pode ser anterior ao mês documental consultado.

Os parâmetros de período não aplicam um filtro diário implícito
sobre a data do pagamento. Empenhos anteriores ao mês consultado
são preservados para permitir os relacionamentos.

A referência documental é validada e preservada em empenhos,
pagamentos e estornos. Ela não integra a identidade financeira.

## Normalização

- Município TCE: texto com três dígitos.
- Órgão e unidade: texto, preservando zeros existentes.
- Exercício: inteiro; aceita entrada AAAA ou AAAA00.
- Datas financeiras: objetos date.
- Dinheiro: Decimal convertido via str, sem somas oficiais em float.
- CNPJ: texto sem máscara e com 14 dígitos.
- Campos booleanos reconhecidos: representações explícitas.

A validação de CNPJ é de formato. Não verifica dígitos verificadores
nem certifica a situação cadastral.

Sem regra oficial de largura para órgão e unidade, códigos como
"2" e "02" não são considerados automaticamente equivalentes.

## Naturezas de despesa

O código completo deve conter oito dígitos.
O elemento é extraído por codigo_elemento_despesa[4:6].

| Elemento | Categoria |
|---|---|
| 30 | Material de consumo |
| 32 | Distribuição gratuita |
| 35 | Consultoria |
| 39 | Outros serviços PJ |
| 40 | TIC PJ |
| 51 | Obras e instalações |
| 52 | Equipamentos e material permanente |

Elemento fora da lista permanece como OUTRA e é reportado.
Natureza inválida gera rejeição com motivo.

A limpeza não repete a exclusão da Câmara, realizada pela ingestão.

## Identidades e duplicidades

A chave do empenho contém:

1. codigo_municipio
2. exercicio_orcamento
3. codigo_orgao
4. codigo_unidade_orcamentaria
5. data_emissao_empenho
6. numero_empenho

A chave do pagamento acrescenta:

7. numero_sub_empenho
8. numero_nota_pagamento

No estorno, são utilizados os aliases numero_nota_empenho e
numero_sub_empenho_nota_pagamento.

Os IDs são SHA-1 do JSON compacto UTF-8 das chaves normalizadas.
A serialização usa ensure_ascii=False e separators=(",", ":").

A identidade do estorno utiliza a chave do pagamento e a data do
estorno. Essa definição ainda precisa ser conferida com dados reais.

Documentos com mesma identidade e conteúdo normalizado equivalente
contam uma vez. Nos documentos financeiros, diferenças apenas na
referência documental não geram uma nova despesa; mantém-se a
maior referência válida.

Diferenças nos demais campos preservados geram conflito e
interrompem o lote. Não há deduplicação por CNPJ nem vínculo por
posição nas listas.

## Pagamentos e estornos

O valor pago vem de valor_nota_pagamento.
valor_empenhado_a_pagar não é utilizado como valor pago.

São rejeitados valores negativos, não finitos ou com frações de
centavo. Não há arredondamento silencioso para ajustar totais.

estado_de_estornado deve ser 0 ou 1.

Os documentos de estorno são relacionados pela chave de pagamento.
A marca e a existência do documento precisam ser conferidas:

- Estado 1 sem documento gera divergência.
- Documento sem estado 1 gera divergência.
- Estorno sem pagamento correspondente gera ocorrência de órfão.

Cada pagamento recebe uma única marca booleana estornado.
O valor líquido exclui cada pagamento estornado uma vez,
independentemente da quantidade de documentos de estorno.

O tratamento implementado é de estorno integral.

Atualmente a conciliação exige o pagamento no próprio lote.
Estornos ligados a pagamentos de outros meses precisam de
integração com os registros persistidos; essa parte está pendente.

## Empresas e pendências

Porte é normalizado para ME, EPP, DEMAIS ou NÃO INFORMADO.

A classificação utiliza o campo cadastral, nunca o nome empresarial.
A opção pelo Simples não substitui o porte.

Consulta sem sucesso mantém a empresa, mesmo sem razão social,
mas não presume porte nem classificação MPE.

ME e EPP são classificados como MPE. MEI explicitamente reconhecido
também classifica como MPE quando a consulta teve sucesso.
Porte DEMAIS com MEI verdadeiro gera conflito bloqueante.

São reconhecidas representações explícitas de MEI/Simples:
S/N, SIM/NÃO/NAO, TRUE/FALSE, 1/0 e booleanos.

Formatos desconhecidos geram alerta e permanecem sem interpretação.
O formato real de MEI ainda deve ser conferido com a fonte.

O cadastro preserva as informações disponíveis, incluindo CNAE,
município, UF, início de atividade, status e momento da consulta.

Somente campos explicitamente identificados como codigo_ibge ou
codigo_municipio_ibge são usados para preencher o IBGE.
Não se presume equivalência com o código municipal TCE.

Pendências são organizadas por CNPJ. Cadastros sem sucesso recebem
pendência quando ela não veio na entrada.

O porte representa o cadastro atual, não o porte histórico na data
da despesa.

## Relacionamentos

São conferidos:

- Pagamento → empenho.
- Empenho → empresa.
- Empenho → órgão e unidade.
- Unidade → órgão.
- Estorno → pagamento.
- Pendência → empresa.

Os pais precisam estar no próprio lote nesta implementação.
A validação contra pais já existentes no banco ainda é pendente.

Órgãos e unidades são identificados incluindo município e exercício.
A chave da unidade também inclui o órgão.

## Relatório e bloqueios

O relatório contém:

- Parâmetros da consulta e contagens de entrada e saída.
- Total empenhado, pago bruto, estornado e líquido.
- Valores e quantidades de pagamentos líquidos por natureza e porte.
- Cobertura de porte conhecido.
- Campos em branco e mudanças na estrutura recebida.
- Órfãos, divergências, rejeições e pendências cadastrais.

Valores monetários e percentuais são textos decimais no JSON.
Datas são serializadas em ISO. Ausência de denominador retorna null.

Impedem aprovação:

- Registros rejeitados por dados inválidos.
- Duplicidades conflitantes.
- Relacionamentos ausentes.
- Divergências de estorno.
- Pagamento anterior ao empenho.
- Estorno anterior ao pagamento.
- Município ou exercício diferente do contexto.
- Conflitos cadastrais identificados como bloqueantes.

Falha na preparação também bloqueia a gravação e envia somente
o relatório de falha à persistência.

Se registros ou totais excederem Numeric(15,2), os totais ficam
apenas em totais_diagnosticos no JSON. Os campos monetários
resumidos ficam nulos no relatório de falha.

## Preparação para o banco

preparar_banco.py projeta somente as colunas das sete tabelas reais.
MAPEAMENTO documenta cada coluna de destino e seu campo de origem.

Principais mudanças de nomes:

| Origem na limpeza | Destino |
|---|---|
| numero_documento_negociante | empenhos.cnpj |
| codigo_elemento_despesa | empenhos.codigo_natureza |
| elemento_despesa | empenhos.elemento |
| data_estorno | estornos.data_estorno_pagamento |
| pendencias | pendencias_cadastrais |

As demais correspondências estão explicitadas em MAPEAMENTO.

IDs e referências são preservados. Valores financeiros continuam
como Decimal, datas como date e códigos como texto.

Campos opcionais ausentes tornam-se None. Campos obrigatórios
ausentes interrompem a preparação.

O limite monetário é 9999999999999.99, correspondente a Numeric(15,2).
consultado_em é convertido para datetime com fuso explícito,
sem inventar um fuso para entradas que não o informem.

categoria_despesa é utilizada no domínio e no relatório.
No modelo atual, a categoria é exposta pelo banco a partir da
natureza e das referências; não é enviada como coluna extra.

## Persistência

PersistenciaBanco conecta o pipeline às funções existentes:

- salvar_despesas_no_banco
- registrar_relatorio_limpeza

O controle do mês precisa ser iniciado pelo serviço antes da carga.
O ano e o mês do controle representam a referência documental,
não necessariamente o exercício do orçamento.

O loader é responsável pela transação de dados, relatório e controle.
Erros de gravação são propagados, sem retorno de sucesso.

Lote reprovado envia somente relatório.
Lote aprovado e preparado pode ser enviado à gravação.

A implementação transacional ainda precisa ser validada com
PostgreSQL de teste. Testes com funções simuladas não comprovam
commit, rollback, migrações ou integridade no banco real.

## Execução em simulação

A partir de dados/:

```python
from app.limpeza.dependencias import executar_pipeline

resultado = executar_pipeline(
    dados_brutos,
    parametros=parametros,
    simular=True,
)
```

A simulação não grava nem chama APIs. Ela recebe dados já coletados.
Também não executa a etapa de preparação para persistência.

aprovado_na_limpeza informa a validação do domínio.
pronto_para_persistencia permanece false na simulação.

## Testes locais

A partir de dados/:

```powershell
python -m unittest discover -s tests/limpeza -v
```

Foram executados 42 testes locais com sucesso:

- 37 testes de limpeza, preparação e persistência simulada.
- 5 testes do auxiliar de pós-carga.

Os dados dos testes são sintéticos.
Os testes não representam validação financeira de um município real.

A suíte usa unittest. A execução com pytest e no CI ainda precisa
ser conferida, assim como o teste ponta a ponta em PostgreSQL.

## Situação e pendências

- Núcleo da limpeza implementado e testado localmente.
- Mapeamento de colunas comparado ao código dos modelos do banco.
- Relatório e adaptador de persistência implementados.
- Serviços antigos ainda não adaptados ao novo contrato.
- Auxiliar pos_carga.py criado, mas ainda não conectado aos serviços.
- Atualização de views e invalidação de cache ponta a ponta pendentes.
- Teste com PostgreSQL descartável pendente.
- Conferência com dados reais, porte/MEI e estornos pendente.
- Conferência de campos e formatos opcionais da fonte pendente.
- Revisão e aprovação em PR pendentes.

O auxiliar de cache atua somente no processo atual. Implantação com
vários processos requer uma estratégia de invalidação compatível.

Os módulos legados limpar_itens.py e limpar_dotacoes.py permanecem
até o aceite do novo fluxo e o atendimento das dependências de LIM-16.

Esta entrega ainda não deve ser considerada pronta para produção.

## Validação com dados reais

Foi validado o retorno coletado de Acaraú, código TCE 004,
exercício orçamentário 2025, referência documental janeiro/2025.

A limpeza e a preparação preservaram:

- 282 empenhos.
- 141 pagamentos.
- 14 órgãos.
- 24 unidades orçamentárias.
- 72 empresas.

Não foram identificados registros rejeitados, relacionamentos
ausentes ou pendências cadastrais nesse recorte.

Totais calculados:

- Empenhado: R$ 13.385.925,90.
- Pago bruto: R$ 593.252,53.
- Estornado: R$ 0,00.
- Pago líquido: R$ 593.252,53.

Nenhum dado foi gravado no banco durante essa validação.
O recorte não contém estornos e não valida casos reais de estorno.

A conferência revelou códigos alfanuméricos AA nos cadastros.
A validação de órgão e unidade foi corrigida para preservá-los,
mantendo a exigência numérica para município e referência documental.

## Pendências para aceite

- LIM-13: integração dos serviços com a nova limpeza,
  atualização de views e invalidação do cache.
- LIM-14: gravação, conferência de totais e rollback em PostgreSQL
  de teste, aguardando ambiente ou execução pela equipe.
- Validação de casos reais com estornos.
- Execução no CI e revisão/aprovação em PR.
- LIM-16: remoção do legado somente após aceite e atendimento
  das dependências previstas no backlog.

Os testes PostgreSQL foram adiados, não considerados aprovados.
A entrega não está liberada para produção.