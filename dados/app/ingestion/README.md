# Ingestão de despesas municipais — TCE-CE e OpenCNPJ

Documentação da ingestão no repositório **mpe-mapping**, atualizada em **23/10/2026**.

Este módulo coleta documentos de despesas do SIM/TCE-CE, exclui a Câmara, seleciona os documentos ligados a credores CNPJ nos elementos solicitados pela limpeza e consulta seus cadastros no OpenCNPJ. A função principal entrega um dicionário Python em memória para a limpeza.

**O resultado da ingestão não é um relatório de despesas de ME.** Ele reúne documentos e cadastros para que a limpeza faça os relacionamentos e os recortes, e a análise calcule os indicadores.

### Como localizar o que você precisa

| Objetivo | Seções |
|---|---|
| Rodar a coleta e escolher os parâmetros | 1, 5 e 6 |
| Entender os arquivos e o fluxo | 2 a 4 |
| Saber quais dados chegam à limpeza | 10 e 11 |
| Relacionar documentos e preparar os recortes | 12, 13 e 16 |
| Usar os clientes separadamente ou conferir a estratégia | 8, 9 e 14 |
| Entender falhas, pendências e problemas de execução | 15 e 20 |
| Executar exemplos e consultar o resultado validado | 17 e 18 |
| Planejar chamadas para outros municípios e anos | 19 |

## 1. Comece por este exemplo

No repositório existente, os módulos ficam em `dados/app/ingestion/`. Os exemplos deste README usam `dados/app/` como diretório de execução, compatível com os imports atuais `from ingestion...`.

Partindo da raiz `mpe-mapping/`:

```bash
cd dados/app
```

Em um arquivo de consumo executado a partir desse diretório, use:

```python
from ingestion.ingestao import buscar_dados

dados = buscar_dados(
    codigo_municipio="004",
    ano_orcamento=2025,
    data_inicio="20250101",
    data_fim="20260930",
    workers=1,
    workers_cnpj=2,
    elementos_despesa=["39", "30", "51", "52", "32", "40", "35"],
)

print(len(dados["empenhos"]))
print(len(dados["pagamentos"]))
print(len(dados["empresas"]))
print(dados["pendencias"])
```

Essa chamada consulta o **orçamento de 2025 de Acaraú**, incluindo referências documentais de janeiro/2025 a setembro/2026. Ela seleciona os sete elementos indicados, exclui a Câmara e não se limita aos pagamentos cuja data ocorreu em 2025. O filtro de porte ME ainda pertence à limpeza.

A função realiza a coleta antes de retornar. As mensagens no terminal mostram o andamento; a variável `dados` só recebe o resultado quando a chamada termina com sucesso.

## 2. Arquivos e responsabilidades

### Organização do repositório

A imagem mostra a ingestão dentro do projeto existente. Os caminhos abaixo são relativos à raiz `mpe-mapping/`:

| Caminho | Papel nesta documentação |
|---|---|
| `dados/app/ingestion/` | Pacote de ingestão TCE e consultas cadastrais. |
| `dados/app/ingestion/testes/` | Pasta existente para os exemplos e testes de consumo. |

A documentação explica como a limpeza consome o retorno, sem presumir um caminho ou uma função já existente para essa etapa.

### Arquivos da ingestão

| Arquivo | Responsabilidade |
|---|---|
| `dados/app/ingestion/ingestao.py` | Recebe os elementos escolhidos pela limpeza, coordena TCE e OpenCNPJ, filtra documentos CNPJ e seus vínculos, reúne os cadastros por CNPJ e as pendências. |
| `dados/app/ingestion/tce.py` | Consulta os cadastros, identifica e exclui a Câmara e coleta documentos com divisão adaptativa, sessões HTTP e novas tentativas. |
| `dados/app/ingestion/opencnpj.py` | Normaliza o documento para consulta, verifica seu formato e consulta o cadastro, informando sucesso ou falha. |
| `dados/app/ingestion/__init__.py` | Arquivo já existente que identifica o pacote. Não precisa executar a coleta ao ser importado. |
| `dados/app/ingestion/pncp.py` | Arquivo existente no repositório. O fluxo atual de `buscar_dados` documentado aqui não o chama. |
| `dados/app/ingestion/testes/exemplo_retorno_limpeza.py` | Local indicado para colocar o exemplo já fornecido, que imprime uma amostra de cada uma das sete coleções. |


Os três módulos usados na coleta são `ingestao.py`, `tce.py` e `opencnpj.py`. O exemplo serve apenas para consumir esses módulos.

### Preparação do ambiente

O projeto foi executado pela usuária com Python 3.14. A dependência externa usada pela ingestão é `requests`.

Ative o ambiente virtual já usado pelo projeto. A partir da raiz `mpe-mapping/`, prepare e execute:

```bash
python -m pip install requests
cd dados/app
python -u -m ingestion.testes.exemplo_retorno_limpeza
```

Se o terminal já estiver em `dados/app/`, execute apenas o comando Python, sem repetir o `cd`.

Se o projeto já tem arquivo de dependências, mantenha `requests` nele e siga a instalação do próprio projeto. Os demais imports da ingestão pertencem à biblioteca padrão.

### Imports e pasta de execução

O nome do import é `ingestion`, embora o caminho no repositório seja `dados/app/ingestion/`. Isso funciona nos exemplos porque o Python é iniciado em `dados/app/`.

Não execute o exemplo com `python ingestion/testes/exemplo_retorno_limpeza.py`. Use `python -m ingestion.testes.exemplo_retorno_limpeza` em `dados/app/`, para que a pasta de execução faça parte do caminho de importação. Não execute diretamente os arquivos `tce.py` ou `opencnpj.py` esperando uma coleta: a entrada pública é `buscar_dados`.

Os módulos fornecidos também usam imports internos `from ingestion.tce ...` e `from ingestion.opencnpj ...`. Trocar somente o import do consumidor para `from app.ingestion...` não adapta esses imports internos. Se o restante do projeto for iniciado a partir de `dados/` ou da raiz, será necessário alinhar a configuração de importação ou os módulos; os comandos deste README adotam o contexto `dados/app/` e não pressupõem essa adaptação.

## 3. Fluxo completo

```mermaid
flowchart TD
    A["buscar_dados"] --> B["TCE: cadastros e documentos sem Câmara"]
    B --> C["Recorte CNPJ e elementos solicitados"]
    C --> D["Documentos vinculados aos credores"]
    C --> E["OpenCNPJ: cadastros únicos"]
    D --> F["Dicionário em memória"]
    E --> F
    F --> G["Limpeza e relacionamentos"]
    G --> H["Persistência dos dados limpos"]
    H --> I["Análise e indicadores"]
```

O que acontece dentro de `buscar_dados`, na ordem:

1. Valida a lista opcional de elementos e a concorrência do OpenCNPJ antes de qualquer chamada de rede.
2. O cliente do TCE valida município, datas, orçamento, estratégia e concorrência.
3. Consulta os órgãos e as unidades daquele município e exercício, identifica a Câmara pelo tipo `02` e a retira do escopo.
4. Coleta empenhos, pagamentos e estornos, dividindo as consultas quando o volume exige.
5. Seleciona os empenhos de credores CNPJ e dos elementos pedidos, mantendo os pagamentos e estornos ligados aos empenhos incluídos.
6. Identifica os CNPJs únicos nos empenhos selecionados, sem gerar listas de posições.
7. Consulta cada CNPJ uma vez nessa execução, com sessões reutilizadas e concorrência controlada.
8. Monta `empresas`, registra as falhas cadastrais em `pendencias` e devolve o dicionário.

As etapas TCE e OpenCNPJ são sequenciais entre si: primeiro os documentos do TCE, depois os cadastros. A concorrência ocorre dentro de cada etapa.

## 4. O que cabe a cada etapa

| Operação | Ingestão atual | Limpeza/análise |
|---|---|---|
| Fazer requisições às APIs | Sim. | Consome o retorno; não precisa repetir as consultas para usar esses registros. |
| Verificar estrutura da resposta e filtros do TCE | Sim. | Pode executar conferências adicionais. |
| Selecionar documentos ligados a CNPJ | Sim. | Recebe esse recorte pronto. |
| Remover máscara do CNPJ para consulta e associação cadastral | Sim. | Também pode padronizar o campo bruto em sua cópia de trabalho. |
| Padronizar todos os campos dos documentos | Não. | Sim: códigos, datas, tipos e valores necessários aos relacionamentos. |
| Excluir Câmara | Sim, pelo cadastro de órgãos, em todas as coleções TCE retornadas. | Recebe esse recorte pronto. |
| Selecionar outros órgãos | Não há parâmetro de lista de órgãos. | Pode restringir ainda mais o retorno. |
| Selecionar elementos de despesa | Sim, quando recebe `elementos_despesa`. | Define a lista ao chamar a ingestão e confere o escopo retornado. |
| Selecionar apenas ME | Não. | Sim, usando o porte e o status da consulta. |
| Excluir pagamentos estornados | Não. | Sim, depois de conferir os documentos. |
| Resolver duplicidades e conflitos financeiros | Não faz uma limpeza geral. | Deve conferir antes de somar. |
| Somar valores, calcular percentuais e indicadores | Não. | Sim. |
| Salvar os dados em arquivo ou banco | Não. | Persistência após a limpeza, conforme o sistema. |

A identificação dos CNPJs únicos evita repetir consultas cadastrais na execução; não calcula valores de despesa.

## 5. Função principal: `buscar_dados`

Importação:

```python
from ingestion.ingestao import buscar_dados
```

Assinatura atual:

```text
buscar_dados(
    codigo_municipio,
    data_inicio,
    data_fim,
    *,
    ano_orcamento=None,
    workers=1,
    workers_cnpj=2,
    elementos_despesa=None,
    empresas_no_banco=None,
)
```

O `*` indica que os parâmetros seguintes devem ser informados pelo nome.

| Parâmetro | Como usar | Padrão/limite |
|---|---|---|
| `codigo_municipio` | Código municipal do TCE, preferencialmente como texto: `"004"`. Não é o código IBGE. | Obrigatório; normalizado para três dígitos. |
| `data_inicio` | Data válida no formato `"20250101"` ou `"2025-01-01"`. Seleciona o mês inicial de referência de pagamentos/estornos. | Obrigatório. |
| `data_fim` | Mesmo formato; seleciona o mês final de referência. | Obrigatório. |
| `ano_orcamento` | Ano inteiro, por exemplo `2025`. | Se omitido, usa o ano de `data_inicio`. |
| `workers` | Quantidade máxima de trabalhadores na coleta TCE. | `1`; aceita inteiros de `1` a `24`. |
| `workers_cnpj` | Quantidade máxima de trabalhadores cadastrais. | `2`; aceita inteiros de `1` a `4`. |
| `elementos_despesa` | Lista de códigos de elemento, por exemplo `["30", "39"]`. | `None`: todos os elementos, ainda sem Câmara e somente CNPJ. Lista vazia é rejeitada. |
| `empresas_no_banco` | Função `lista_de_cnpjs -> {cnpj: cadastro}` com os CNPJs já gravados; eles não são consultados no OpenCNPJ. | `None`: consulta todos. |

Use `ano_orcamento=2025`, não `ano_orcamento=202500`. A conversão para o formato do SIM é feita pelo cliente.

O ano do orçamento deve estar entre 2007 e o ano de `data_fim`. O início não pode ser posterior ao fim nem pertencer a um ano anterior ao orçamento. Valores booleanos não são aceitos como ano ou quantidade de trabalhadores.

Uma chamada consulta um município e um orçamento. Ela não coleta automaticamente vários exercícios.

`orgaos`, `elementos`, `porte`, `pasta_checkpoint`, `estrategia` e `validar_adaptativa` **não são parâmetros de `buscar_dados`**. O nome do novo parâmetro é exatamente `elementos_despesa`. As duas últimas opções estão disponíveis diretamente no cliente TCE, explicado adiante.

### Como a limpeza escolhe os elementos

A lista é configuração da chamada; não precisa editar o módulo de ingestão para mudar o recorte:

```python
from ingestion.ingestao import buscar_dados

elementos_da_limpeza = ["30", "39"]
dados = buscar_dados(
    codigo_municipio="004",
    data_inicio="20250101",
    data_fim="20260930",
    ano_orcamento=2025,
    elementos_despesa=elementos_da_limpeza,
)

assert all(
    str(e["codigo_elemento_despesa"]).strip()[4:6] in elementos_da_limpeza
    for e in dados["empenhos"]
)
```

| Chamada | Recorte retornado |
|---|---|
| `elementos_despesa=["30"]` | Somente material de consumo e seus documentos vinculados. |
| `elementos_despesa=["39", "30", "51", "52", "32", "40", "35"]` | Os sete elementos do levantamento. |
| Parâmetro omitido ou `elementos_despesa=None` | Todos os elementos disponíveis no recorte CNPJ, sem Câmara. |
| `elementos_despesa=[]` | Erro antes da coleta; não significa “todos”. |

Aceita lista, tupla ou conjunto de códigos como texto ou inteiros. Códigos de um dígito são completados com zero; repetidos são unificados internamente. Não aceita texto solto (`"30"`), booleanos ou natureza completa (`"33903000"`). Informe `["30"]`, com o elemento de dois dígitos.

O filtro extrai o elemento de `codigo_elemento_despesa` do empenho (`33903000` → `30`), preservando o campo original. Pagamentos e estornos são filtrados pelo vínculo com esse empenho, pois não precisam trazer a natureza nem o CNPJ. Uma natureza inválida em um empenho CNPJ impede aplicar a seleção e interrompe a entrega, sem exclusão silenciosa.

O filtro acontece depois das requisições documentais ao TCE e antes do OpenCNPJ. Portanto, não promete menos requisições TCE; reduz o volume entregue à limpeza e evita consultar cadastros de empresas que só apareçam fora dos elementos escolhidos. A Câmara é retirada antes das consultas divididas por órgão/unidade. Uma consulta mensal geral ainda pode recebê-la, mas seus documentos não são entregues.

## 6. Entenda as três referências de tempo

| Informação | Exemplo | Significado |
|---|---|---|
| Exercício do orçamento | `2025`, enviado ao SIM como `202500` | A qual orçamento os documentos estão vinculados. |
| Referência documental | `202601` | Mês selecionado na API pelo parâmetro `data_referencia_doc`. |
| Data do pagamento | `"2026-01-06T00:00:00"` | Data registrada no campo `data_nota_pagamento`. |

Essas informações não são intercambiáveis. Para reproduzir o recorte que foi conferido, mantivemos pagamentos de referências posteriores a 2025 vinculados ao orçamento de 2025.

### As datas da função selecionam meses, não dias

Uma chamada de `2025-01-10` até `2025-01-20` consulta a referência `202501`. A ingestão não aplica um filtro diário sobre `data_nota_pagamento`.

Se a análise precisar de um intervalo de dias de pagamento, a limpeza deve aplicar esse filtro explicitamente depois da coleta. Filtrar pela data do pagamento também é um recorte diferente de filtrar pela referência documental.

### Os empenhos podem começar antes de `data_inicio`

Os empenhos são buscados desde janeiro do orçamento até o mês final. Isso permite relacionar pagamentos posteriores aos empenhos que os originaram.

Por exemplo, para `ano_orcamento=2025`, início `20260101` e fim `20260930`:

- Pagamentos e estornos: referências de janeiro a setembro/2026.
- Empenhos: referências de janeiro/2025 a setembro/2026.

Esse comportamento é intencional. Não descarte os empenhos anteriores ao mês inicial sem considerar os vínculos dos pagamentos.

## 7. Fontes e rotas utilizadas

Base TCE: <https://api-dados-abertos.tce.ce.gov.br/sim>

| Rota | Coleção no retorno |
|---|---|
| `/orgaos` | `orgaos` |
| `/unidades_orcamentarias` | `unidades_orcamentarias` |
| `/notas_empenhos` | `empenhos` |
| `/notas_pagamentos` | `pagamentos` |
| `/estornos_pagamentos` | `estornos` |

Os parâmetros básicos são `codigo_municipio`, `exercicio_orcamento`, `$format=json`, `$count=1000` e `$start_index=0`. Nas consultas documentais entra `data_referencia_doc`. Na divisão do volume entram `codigo_orgao` e, se necessário, `codigo_unidade_orcamentaria`.

O TCE entrega a lista no campo `elements`; o cliente extrai essa lista. Quem usa `dados["pagamentos"]`, por exemplo, já recebe a lista de documentos, sem precisar acessar `elements`.

Base OpenCNPJ: <https://api.opencnpj.org>. Cada consulta usa `GET /<cnpj>`.

Esta versão não usa PNCP, BrasilAPI, XML do portal, rotas de itens/dotações de contratações ou uma rota de favorecidos para montar o retorno. Os credores são identificados nos empenhos. Eles não devem ser chamados automaticamente de vencedores de itens de licitação.

## 8. Como funciona a coleta adaptativa

Para cada rota documental e mês:

1. Consulta o mês com todos os órgãos.
2. Verifica o limite sobre a resposta original, antes de remover a Câmara. Se recebe menos de 1.000 registros, usa os documentos restantes dessa resposta.
3. Se recebe 1.000 ou mais, substitui essa resposta pela coleta separada pelos órgãos mantidos, sem consultar a Câmara separadamente.
4. Se um órgão atinge 1.000 ou mais, substitui a resposta dele pela coleta separada por suas unidades.
5. Se uma unidade também atinge 1.000 ou mais, interrompe a coleta: o código não possui uma divisão adicional que comprove a cobertura.

As respostas de teste do limite não são somadas novamente às partes. Isso evita contar a resposta mensal e a resposta por órgão como documentos adicionais.

Ao dividir, o cliente verifica se os registros já recebidos continuam representados nas partes, considerando seu conteúdo e sua multiplicidade. Não transforma isso em uma deduplicação geral dos documentos.

O código não percorre páginas gerais com `$start_index=1000`, `2000` etc. Essa abordagem foi substituída porque, nas conferências anteriores, a paginação geral apresentou omissões.

Uma resposta mensal abaixo do limite, sozinha, não prova que a API publicou todos os documentos existentes. A estratégia foi conferida contra a coleta de referência de Acaraú; isso não certifica automaticamente qualquer outro município ou exercício.

Órgãos e unidades são consultados para o município e exercício informados. A lista de órgãos não é fixa no código. A Câmara é identificada por `codigo_tipo_unidade="02"`, sem fixar seu código de órgão. Ela e suas unidades saem dos cadastros retornados; seus documentos saem das três coleções. Se não for possível identificar a Câmara ou seu código tiver classificação conflitante, a coleta interrompe para revisão do cadastro.

## 9. Sessões, concorrência e desempenho

O TCE mantém uma sessão HTTP por trabalhador, além da sessão usada pela thread principal nos cadastros iniciais. As sessões são reutilizadas e fechadas ao final, inclusive quando a coleta falha.

O OpenCNPJ divide os CNPJs únicos entre até `workers_cnpj` trabalhadores. Cada um tem sua própria sessão, reutilizada no seu lote e fechada quando ele termina. As sessões não são compartilhadas simultaneamente entre trabalhadores.

A ordem de conclusão das requisições pode variar. O cliente TCE monta o resultado na ordem programada das tarefas; `empresas` é montada na ordem da primeira ocorrência dos CNPJs nos empenhos filtrados. Essa ordem não é uma chave persistente nem uma garantia de ordenação cronológica.

O reaproveitamento de sessão reduz a necessidade de criar conexões repetidamente. O tempo ainda depende da rede, do serviço, do volume e das novas tentativas. Os limites aceitos de trabalhadores não são uma recomendação para usar o máximo em toda execução.

**Limite de 100 requisições por minuto.** Todas as chamadas ao OpenCNPJ passam por um limitador único do processo (`opencnpj.LIMITADOR`, janela deslizante de 60 s mais 1 s de margem). Ele vale para todos os trabalhadores, para todas as chamadas de `buscar_dados` e para as novas tentativas: cada tentativa HTTP conta. Ao atingir o limite, a consulta espera a vaga abrir; ela nunca ultrapassa. Por isso `workers_cnpj` não aumenta a vazão acima de 100 por minuto.

**CNPJ que já está no banco não é consultado.** Passe `empresas_no_banco=buscar_empresas_no_banco` (de `app.database.empresas_existentes`) para `buscar_dados`; `fluxo_ingestao` já faz isso. Só conta quem tem cadastro completo em `empresas` (`status_consulta="sucesso"`, ou linha antiga sem status mas com razão social). Esses CNPJs entram em `empresas` com o cadastro vindo do banco (`fonte_cadastral="banco_de_dados"`), a limpeza devolve a mesma linha e não há pendência. Sem o parâmetro, todos os CNPJs são consultados. **HTTP 403 interrompe a ingestão:** é o desafio anti-bot do Cloudflare, e insistir só atrapalha. O cliente marca `status="bloqueado"` sem repetir; `buscar_dados` levanta `OpenCNPJBloqueado` na primeira ocorrência (nada do mês é devolvido ou gravado) e `fluxo_ingestao` encerra tudo, deixa o mês em curso como falha e informa o motivo em `interrompida`. Consultas sem sucesso (timeout, 429, não encontrado) ficam como pendência e são tentadas de novo na próxima ingestão.

## 10. Recorte de CNPJ aplicado pela ingestão

Um empenho entra no recorte quando as duas condições são satisfeitas:

1. `codigo_tipo_negociante`, convertido para texto e sem espaços nas pontas, é `"1"`.
2. O documento normalizado contém exatamente 14 dígitos ASCII.

A ingestão mantém os pagamentos e estornos cujas chaves apontam para empenhos incluídos nesse recorte. PF e os demais tipos de negociante ficam fora dele, mesmo que seja possível encontrar números em seus documentos.

Um pagamento/estorno sem empenho correspondente impede determinar esse recorte e gera erro. Credor, tipo de credor ou natureza conflitante na mesma chave de empenho também interrompe a coleta.

Essa verificação não é uma validação dos dígitos verificadores do CNPJ. O código também não aceita CNPJs alfanuméricos nesta versão.

Os documentos preservados mantêm os campos e valores recebidos. Por exemplo, a unidade pode continuar como `"01  "` e o nome do credor pode continuar diferente da razão social atual. A normalização usada na consulta não reescreve automaticamente `numero_documento_negociante` nos empenhos.

A Câmara já foi excluída pelo cliente TCE. Se `elementos_despesa` foi informado, o recorte CNPJ é combinado com essa seleção. Não há filtro de ME, EPP ou Demais: a limpeza recebe os portes disponíveis e decide a classificação.

## 11. Estrutura completa do retorno

O retorno é um `dict` com estas sete chaves:

```python
{
    "empenhos": [...],
    "pagamentos": [...],
    "estornos": [...],
    "orgaos": [...],
    "unidades_orcamentarias": [...],
    "empresas": [...],
    "pendencias": [...],
}
```

| Chave | Tipo | Conteúdo |
|---|---|---|
| `empenhos` | `list[dict]` | Empenhos CNPJ, sem Câmara, dos elementos solicitados; todos os elementos se a seleção for `None`. |
| `pagamentos` | `list[dict]` | Pagamentos relacionados a esses empenhos. |
| `estornos` | `list[dict]` | Documentos de estorno relacionados a esses empenhos. |
| `orgaos` | `list[dict]` | Cadastros dos órgãos do município, sem Câmara. |
| `unidades_orcamentarias` | `list[dict]` | Cadastros das unidades do exercício, sem as da Câmara. |
| `empresas` | `list[dict]` | Um cadastro/resultado por CNPJ único, inclusive quando a consulta falhou. |
| `pendencias` | `list[dict]` | Falhas cadastrais que precisam de tratamento. Pode ser `[]`. |

Após a exclusão da Câmara, os cadastros de órgãos e unidades não são reduzidos aos que tenham documentos CNPJ dos elementos pedidos na lista final. Uma coleção vazia não tem um registro fictício para representar ausência de dados.

### 11.1. Empenhos

Campos principais:

| Campo | Uso |
|---|---|
| `codigo_municipio`, `exercicio_orcamento` | Contexto municipal e orçamentário. |
| `codigo_orgao`, `codigo_unidade_orcamentaria` | Órgão e unidade do documento. |
| `data_emissao_empenho`, `numero_empenho` | Identificação do empenho, junto aos campos anteriores. |
| `data_referencia_doc` | Referência em que o documento foi consultado. |
| `codigo_elemento_despesa` | Código de natureza com oito dígitos usado para extrair o elemento. |
| `numero_documento_negociante` | Documento do credor, usado para associar seu cadastro. |
| `codigo_tipo_negociante` | Tipo do credor; `"1"` no recorte CNPJ. |
| `nome_negociante` | Nome informado no TCE. |
| `valor_empenhado` | Valor do empenho; não é o total pago. |

Há outros campos, como função, subfunção, fonte e histórico. A ingestão não reduz cada registro somente aos campos desta tabela.

### 11.2. Pagamentos

Além dos campos que apontam para o empenho, os principais são:

| Campo | Uso |
|---|---|
| `numero_sub_empenho` | Parte da identidade do pagamento. |
| `numero_nota_pagamento` | Parte da identidade do pagamento. |
| `data_referencia_doc` | Referência documental da consulta. |
| `data_nota_pagamento` | Data do pagamento. |
| `valor_nota_pagamento` | Valor usado na soma dos pagamentos, após o tratamento. |
| `valor_empenhado_a_pagar` | Outro valor informado pelo TCE; não substituir o valor da nota de pagamento por ele. |
| `estado_de_estornado` | Estado que deve ser conferido no tratamento. No teste validado, `0` significa mantido e `1`, estornado. |

O pagamento não precisa repetir o CNPJ nem a natureza. Essas informações são obtidas pelo seu empenho.

### 11.3. Estornos

| Campo no estorno | Correspondência |
|---|---|
| `numero_nota_empenho` | `numero_empenho` no empenho/pagamento. |
| `numero_sub_empenho_nota_pagamento` | `numero_sub_empenho` no pagamento. |
| `numero_nota_pagamento` | Número da nota de pagamento. |
| `data_emissao_empenho` | Data usada na chave do empenho. |
| `data_estorno_pagamento` | Data registrada para o estorno. |
| `data_referencia_doc` | Referência documental do estorno. |

Também acompanham município, exercício, órgão e unidade, além de campos como justificativa. A ingestão não calcula um valor líquido a partir dessa coleção.

### 11.4. Órgãos e unidades

Órgãos trazem, entre outros campos, `codigo_orgao`, `nome_orgao` e `codigo_tipo_unidade`. Unidades trazem `codigo_orgao`, `codigo_unidade_orcamentaria`, `nome_unidade` e informações de tipo.

A unidade deve ser identificada com município, exercício e órgão, além do seu próprio código. Não associe duas unidades de órgãos diferentes apenas porque ambas têm código `"01"`.

### 11.5. Empresas

O cadastro recebido do OpenCNPJ é preservado e recebe os campos de controle da ingestão:

| Campo | Presença e significado |
|---|---|
| `cnpj` | Sempre presente, normalizado para o documento consultado. |
| `status_consulta` | Sempre presente; indica se a consulta foi bem-sucedida. |
| `erro_consulta` | Sempre presente; `None` no sucesso ou mensagem no caso de falha. |
| `fonte_cadastral` | Sempre presente; base do OpenCNPJ utilizada. |
| `consultado_em` | Sempre presente; momento em que a consulta terminou. |
| `referencia_base_cadastral` | Mantido se fornecido pelo cadastro; caso contrário, `None`. Não é preenchido com uma competência histórica inventada. |
| `porte_empresa` | Mantido se fornecido; caso contrário, `None`. |
| `razao_social`, `nome_fantasia`, `situacao_cadastral`, CNAEs, endereço etc. | Dependem do conteúdo retornado pelo serviço; não presumir presença em uma consulta que falhou. |

Campos e listas adicionais do OpenCNPJ podem existir. Use `.get()` para dados cadastrais opcionais.

Uma consulta sem sucesso mantém o CNPJ e seu status de consulta. Ela não remove os empenhos ou os pagamentos dessa empresa.

### 11.6. Pendências

Quando uma consulta cadastral falha, a pendência contém:

```python
{
    "cnpj": "<documento consultado>",
    "motivo": "consulta_cadastral_sem_sucesso",
    "status_consulta": "timeout",  # Exemplo de status; pode ser outro.
    "erro_consulta": "<mensagem recebida>",
}
```

Esse exemplo é estrutural, não o registro de uma empresa real em falha. Se não houver falhas, o retorno é `dados["pendencias"] == []`.

Não classifique uma pendência como Demais, EPP ou ME por falta de informação.

O retorno não contém `metadados`. Município, orçamento, período e elementos são definidos nos argumentos da chamada. Os documentos mantêm seus próprios campos de identificação, e a ingestão continua validando respostas, limites e vínculos internamente. Se a integração precisar registrar o período solicitado, ela deve guardar os próprios parâmetros fora deste retorno.

## 12. Relacionamento entre as coleções

### 12.1. Chave de um empenho

Use os seis campos juntos:

```python
(
    codigo_municipio,
    exercicio_orcamento,
    codigo_orgao,
    codigo_unidade_orcamentaria,
    data_emissao_empenho,
    numero_empenho,
)
```

O pagamento traz esses campos e deve apontar para o empenho correspondente.

Não use somente o número do empenho. Ele pode se repetir em contextos diferentes. Também não exija igualdade de `data_referencia_doc` entre empenho, pagamento e estorno: são documentos que podem aparecer em meses distintos.

### 12.2. Chave de um pagamento

Acrescente à chave do empenho:

```python
(
    numero_sub_empenho,
    numero_nota_pagamento,
)
```

A chave tem oito campos no total. Para localizar o pagamento de um estorno, faça antes as duas correspondências de nomes indicadas na seção de estornos.

### 12.3. Funções de chave para a limpeza

As funções abaixo são exemplos para a etapa de limpeza, usando a mesma normalização básica das chaves. Não é necessário chamar funções privadas da ingestão.

```python
from datetime import datetime


def chave_empenho(registro, *, estorno=False):
    campos = (
        "codigo_municipio",
        "exercicio_orcamento",
        "codigo_orgao",
        "codigo_unidade_orcamentaria",
        "data_emissao_empenho",
        "numero_nota_empenho" if estorno else "numero_empenho",
    )
    valores = [str(registro.get(c) if registro.get(c) is not None else "").strip()
               for c in campos]
    if any(not valor for valor in valores):
        raise ValueError("Chave incompleta")
    valores[4] = datetime.fromisoformat(valores[4]).date().isoformat()
    return tuple(valores)


def chave_pagamento(registro, *, estorno=False):
    campo_sub = "numero_sub_empenho_nota_pagamento" if estorno else "numero_sub_empenho"
    sub = str(registro.get(campo_sub) or "").strip()
    nota = str(registro.get("numero_nota_pagamento") or "").strip()
    if not sub or not nota:
        raise ValueError("Pagamento sem subempenho ou número de nota")
    return chave_empenho(registro, estorno=estorno) + (sub, nota)
```

### 12.4. Pagamento → empenho → cadastro da empresa

Este exemplo pressupõe que `dados` já recebeu a coleta e que as funções de chave acima foram definidas:

```python
from ingestion.opencnpj import normalizar_cnpj

empenhos_por_chave = {}
for empenho in dados["empenhos"]:
    k = chave_empenho(empenho)
    if k in empenhos_por_chave:
        anterior = empenhos_por_chave[k]
        mesmo_credor = (
            normalizar_cnpj(anterior.get("numero_documento_negociante"))
            == normalizar_cnpj(empenho.get("numero_documento_negociante"))
        )
        mesma_natureza = (
            str(anterior.get("codigo_elemento_despesa")).strip()
            == str(empenho.get("codigo_elemento_despesa")).strip()
        )
        if not mesmo_credor or not mesma_natureza:
            raise ValueError(f"Empenhos conflitantes: {k}")
    empenhos_por_chave[k] = empenho

empresas_por_cnpj = {empresa["cnpj"]: empresa for empresa in dados["empresas"]}

for pagamento in dados["pagamentos"]:
    empenho = empenhos_por_chave.get(chave_empenho(pagamento))
    if empenho is None:
        raise ValueError("Pagamento sem empenho")
    cnpj = normalizar_cnpj(empenho["numero_documento_negociante"])
    empresa = empresas_por_cnpj.get(cnpj)
    # A partir daqui, a limpeza trata pagamento, empenho e cadastro relacionados.
```

Montar esses dicionários relaciona os dados; isso ainda não exclui estornos, deduplica pagamentos ou seleciona ME.

### 12.5. Empenhos de uma empresa pelo CNPJ

O retorno não contém listas de posições dos empenhos. Para obter os documentos de uma empresa, compare o CNPJ normalizado:

```python
from ingestion.opencnpj import normalizar_cnpj

empresa = dados["empresas"][0]
cnpj = normalizar_cnpj(empresa["cnpj"])

empenhos_da_empresa = [
    empenho for empenho in dados["empenhos"]
    if normalizar_cnpj(empenho["numero_documento_negociante"]) == cnpj
]
```

Esse exemplo pressupõe uma lista de empresas não vazia. Para processar muitas empresas, a limpeza pode montar uma única vez um dicionário de listas de empenhos por CNPJ e reutilizá-lo.

O vínculo pelo CNPJ continua válido se a limpeza reordenar os empenhos. Já pagamentos e estornos devem ser relacionados aos empenhos pelas chaves compostas descritas acima, pois não precisam repetir o CNPJ.

`dados["empenhos"][0]`, `dados["pagamentos"][0]` e `dados["empresas"][0]` não formam necessariamente a mesma despesa. Não relacione coleções com `zip()` ou pela posição.

## 13. Tratamentos para reproduzir o recorte de despesas

Esta seção descreve o tratamento usado no teste separado. Não são operações executadas por `buscar_dados`.

### Órgãos e Câmara

A Câmara já é retirada dentro de `tce.py`, identificada por `codigo_tipo_unidade="02"` no cadastro do exercício. A limpeza não precisa repetir essa exclusão e não deve tentar reencontrá-la em `dados["orgaos"]`: ela também foi retirada desse catálogo.

Em Acaraú/2025, o código identificado foi `"01"`. A identificação é refeita para cada município/orçamento. Se quiser restringir outros órgãos, a limpeza pode aplicar um recorte adicional depois de receber os dados; não existe um parâmetro de lista de órgãos nesta versão.

### Natureza e elemento de despesa

A seleção deve ser passada pela limpeza na chamada `buscar_dados(..., elementos_despesa=[...])`, conforme a seção 5. O campo `codigo_elemento_despesa` do empenho contém oito dígitos. Para conferir o elemento no retorno:

```python
import re

natureza = str(empenho["codigo_elemento_despesa"]).strip()
if not re.fullmatch(r"[0-9]{8}", natureza):
    raise ValueError("Natureza exige revisão")
elemento = natureza[4:6]
```

Exemplo: `33903000` corresponde ao elemento `30`. Preserve também o código completo, pois um mesmo elemento pode aparecer em diferentes naturezas completas.

| Elemento | Descrição usada no teste |
|---|---|
| `39` | Outros serviços de terceiros — Pessoa Jurídica |
| `30` | Material de consumo |
| `51` | Obras e instalações |
| `52` | Equipamentos e material permanente |
| `32` | Material, bem ou serviço para distribuição gratuita |
| `40` | Serviços de tecnologia da informação e comunicação — PJ |
| `35` | Serviços de consultoria |

### Estornos

No teste validado:

1. Relacionamos os estornos aos pagamentos pela chave de oito campos.
2. Conferimos se o estado do pagamento era `0` ou `1`.
3. Exigimos consistência entre estado `1` e existência do estorno vinculado.
4. Excluímos uma vez o pagamento estornado.

Não subtraia o mesmo pagamento por estar marcado como estornado e depois subtraia novamente ao percorrer `estornos`. Uma divergência entre estado e documentos precisa de revisão; não deve ser resolvida silenciosamente.

A coleção de estornos do exemplo não traz um valor financeiro próprio a ser somado indiscriminadamente. O teste trata a nota vinculada como estornada integralmente; não implementa um cálculo genérico de estorno parcial.

### Duplicidades

Não deduplique despesas por CNPJ. Uma empresa pode receber muitos pagamentos legítimos.

Use a identidade do pagamento e confira data, valor e estado. Se a mesma chave se repetir com o mesmo conteúdo relevante, o teste conta uma vez. Se os dados relevantes forem conflitantes, interrompe a conferência.

A ingestão não remove documentos apenas porque têm o mesmo CNPJ. Ela evita a repetição da consulta cadastral, que é outra operação.

### Valores monetários

Use `valor_nota_pagamento` após os relacionamentos e exclusões. Não use `valor_empenhado` para representar o que foi pago.

Os números JSON são decodificados pelo cliente. A limpeza deve converter os valores de trabalho para `Decimal` antes das somas:

```python
from decimal import Decimal

valor = Decimal(str(pagamento["valor_nota_pagamento"]))
if not valor.is_finite():
    raise ValueError("Valor monetário não finito")
```

Evite `Decimal(valor_float)`, que incorpora a representação binária do float. Confira valores negativos e precisão inadequada conforme a regra do sistema; o teste de ME interrompe em valores negativos ou frações de centavo. Não arredonde diferenças silenciosamente para fazer um total coincidir.

### Porte ME

A seleção usa `porte_empresa` de uma consulta com `status_consulta == "sucesso"`. O teste reconhece formas equivalentes como `ME`, `Microempresa (ME)` e código `01`, quando a limpeza normaliza essas representações explicitamente. Essa classificação não é uma função fornecida pelos três módulos da coleta.

- EPP e Demais não entram no total ME.
- Nome empresarial contendo “ME” não define porte.
- Opção pelo Simples não substitui o campo de porte.
- MEI entra nesse teste somente quando o cadastro o classifica no porte ME.
- Falha de consulta ou porte não reconhecido permanece pendente, sem classificação presumida.
- Porte consultado agora não comprova o porte histórico em 2025.
- Situação cadastral atual, isoladamente, não é motivo para descartar um pagamento passado no teste.

Não compare o total de CNPJ da ingestão com um total do portal que também inclua PF esperando igualdade automática. No recorte dos sete elementos de Acaraú os controles gerais conferiram; isso não deve ser presumido para outro recorte.

## 14. Funções adicionais disponíveis

### `buscar_documentos_tce`: somente TCE

```python
from ingestion.tce import buscar_documentos_tce

documentos = buscar_documentos_tce(
    "004", "20250101", "20260930",
    ano_orcamento=2025,
    workers=1,
    estrategia="adaptativa",
    validar_adaptativa=False,
)
```

Retorna somente as cinco coleções TCE: `empenhos`, `pagamentos`, `estornos`, `orgaos` e `unidades_orcamentarias`. **Exclui a Câmara, mas não aplica o recorte CNPJ/elementos e não consulta empresas.** Portanto, não é equivalente a trocar `buscar_dados` por essa função e esperar as mesmas sete coleções ou as mesmas quantidades.

Assinatura:

```text
buscar_documentos_tce(
    codigo_municipio,
    data_inicio,
    data_fim,
    *,
    ano_orcamento=None,
    workers=1,
    estrategia="adaptativa",
    validar_adaptativa=False,
)
```

| Opção | Comportamento |
|---|---|
| `estrategia="adaptativa"` | Começa por mês e divide quando atinge o limite. É o padrão usado pela função principal. |
| `estrategia="por_orgao"` | Consulta mês/órgão diretamente; mantém a divisão por unidade quando necessária. |
| `validar_adaptativa=True` | Além das divisões, compara os meses abaixo do limite com consultas por órgão. Exige estratégia adaptativa e aumenta o número de requisições. |

Para comparar estratégias, use essa função diretamente e mantenha o mesmo município, exercício e referências. A comparação considera conteúdos e multiplicidades, sem exigir a mesma ordem das respostas. Diferenças interrompem a coleta nesse modo de conferência.

### `normalizar_cnpj`: preparar o documento

```python
from ingestion.opencnpj import normalizar_cnpj

cnpj = normalizar_cnpj("12.345.678/0001-90")
print(cnpj)  # 12345678000190; exemplo de formatação, não de validade cadastral.
```

Remove pontos, barra, hífen e espaços. `None` vira texto vazio. Não completa zeros, não recupera zeros que já tenham sido perdidos e não verifica dígitos verificadores. Preserve CNPJ como texto desde a entrada.

### `buscar_empresa_opencnpj`: consultar um cadastro

```python
from ingestion.opencnpj import buscar_empresa_opencnpj

consulta = buscar_empresa_opencnpj("53963105000102", detalhar=True)
if consulta["status"] == "sucesso":
    empresa = consulta["dados"]
    print(empresa.get("porte_empresa"))
else:
    print(consulta["status"], consulta["erro"])
```

Assinatura: `buscar_empresa_opencnpj(cnpj, detalhar=False, *, sessao=None)`.

| Modo | Retorno |
|---|---|
| `detalhar=False` | Dicionário do cadastro no sucesso; `None` se a consulta não fornecer cadastro válido. |
| `detalhar=True` | Dicionário com `cnpj`, `status`, `dados` e `erro`, inclusive nas falhas tratadas. |

`status` no retorno direto vira `status_consulta` em `empresas`. `erro` vira `erro_consulta`. `dados` é o cadastro, que fica expandido no registro da empresa, não dentro de outra chave `dados` em `dados["empresas"]`.

Se uma sessão for passada, o chamador é responsável por fechá-la. Sem `sessao`, a função abre e fecha uma sessão para aquela chamada. Na coleta completa, a orquestração já faz esse gerenciamento; a limpeza normalmente só precisa consultar o cadastro que está no retorno, não chamar a API outra vez.

Funções com nome iniciado por `_` são auxiliares de implementação. Não as use como contrato da limpeza: seus parâmetros podem mudar quando o cliente é ajustado.

## 15. Falhas e novas tentativas

### TCE

- Até **6 tentativas no total** por consulta lógica.
- Repete falhas temporárias de transporte, JSON inválido e HTTP `429`, `500`, `502`, `503`, `504`.
- Esperas crescentes, com pequena variação aleatória: aproximadamente 2, 4, 8, 16 e 30 segundos antes das novas tentativas, ou mais se houver `Retry-After` em segundos inteiros.
- Outros erros HTTP e falha de verificação de certificado interrompem sem repetir esse erro.
- Resposta com estrutura inválida ou registro fora dos filtros interrompe, em vez de ser interpretada como uma lista vazia.
- O timeout configurado é 60 segundos. É um limite de conexão/leitura do cliente, não um prazo máximo para a coleta inteira.

Se uma consulta necessária não puder terminar, a função principal levanta uma exceção e não devolve um resultado parcial para a limpeza. O cancelamento procura impedir o início de novas chamadas; uma chamada de rede já em andamento pode levar algum tempo para encerrar.

### OpenCNPJ

Até **3 tentativas no total** para falhas temporárias, com timeout de 10 segundos para conexão e 30 para leitura. As esperas normais entre tentativas são 1 e 2 segundos, aumentadas quando indicado por `Retry-After`; nesse cliente, o cabeçalho também pode ser interpretado como data HTTP.

| Status | Significado |
|---|---|
| `sucesso` | Resposta é um dicionário e contém o CNPJ solicitado. Isso não certifica a validade de todos os demais campos cadastrais. |
| `cnpj_invalido` | Documento não contém 14 dígitos no formato aceito; disponível no uso direto do cliente. |
| `nao_encontrado` | API retornou HTTP 404. |
| `timeout` | Consulta terminou sem sucesso por timeout. |
| `resposta_invalida` | JSON inválido, estrutura incompatível ou CNPJ diferente do solicitado. |
| `erro_consulta` | Outras falhas HTTP/transporte tratadas pelo cliente. |

HTTP 404 e resposta cadastral incompatível não são repetidos. Outros HTTP não temporários também não são repetidos. Falhas cadastrais tratadas produzem pendências; não significam que a coleta financeira inteira foi descartada. Uma exceção inesperada fora desse tratamento ainda pode interromper a função.

### Como usar uma coleta com pendências

```python
if dados["pendencias"]:
    for pendencia in dados["pendencias"]:
        print(pendencia["cnpj"], pendencia["status_consulta"], pendencia["erro_consulta"])
```

Mantenha os documentos financeiros e marque a classificação cadastral como não resolvida. Se esses valores interferem no indicador ME, o resultado desse indicador não deve ser apresentado como totalmente conferido até resolver a pendência.

O retorno bem-sucedido pode conter pendências cadastrais. `pendencias=[]` não é uma prova de que todas as regras financeiras da limpeza foram aplicadas.

## 16. Como conectar a limpeza ao retorno

O uso normal é uma chamada de ingestão, seguida do processamento do mesmo objeto. Um consumidor em `dados/app/analise/` ou no módulo de limpeza pode importar `buscar_dados` usando o mesmo contexto de execução `dados/app/`:

```python
from ingestion.ingestao import buscar_dados
```

Para iniciar um consumidor que esteja em um subpacote, prefira a execução por módulo a partir de `dados/app/`, como no exemplo da seção 17. O caminho real do consumidor deve ser o que já existe no projeto.

```python
dados = buscar_dados(
    "004", "20250101", "20260930",
    ano_orcamento=2025, workers=1, workers_cnpj=2,
    elementos_despesa=["39", "30", "51", "52", "32", "40", "35"],
)

empenhos = dados["empenhos"]
pagamentos = dados["pagamentos"]
estornos = dados["estornos"]
empresas = dados["empresas"]
```

A equipe implementa a função de limpeza que recebe esse dicionário. Os nomes abaixo ilustram a integração; `limpar_dados` e `salvar_dados_limpos` não são funções fornecidas pelo módulo de ingestão:

```python
# Exemplo conceitual, usando funções que devem existir no restante do sistema.
# dados_limpos = limpar_dados(dados)
# salvar_dados_limpos(dados_limpos)
```

Uma sequência de trabalho para esse recorte:

1. Definir município, orçamento, período e elementos na chamada; conferir os documentos retornados e os status em `empresas` e `pendencias`.
2. Preparar as chaves sem alterar códigos ou perder zeros.
3. Resolver os vínculos entre documentos e cadastros.
4. Identificar conflitos e duplicidades.
5. Aplicar apenas recortes adicionais de órgãos, se necessários; a Câmara já está excluída.
6. Conferir e tratar os pagamentos estornados.
7. Conferir os elementos solicitados e classificar o porte com as pendências explícitas.
8. Converter e validar os valores monetários.
9. Persistir os dados limpos com as chaves e a origem necessárias à rastreabilidade.
10. Na análise, somar e calcular indicadores sobre esse recorte tratado.

Não reutilize um contrato antigo baseado em `itens`, `dotacoes`, `indices_itens` ou `resumo` como se esses campos ainda existissem no retorno. Nesta versão as despesas são ligadas a empenhos e pagamentos, e o vínculo cadastral usa o CNPJ normalizado do credor, sem listas de posições.

## 17. Executar o exemplo de retorno

### Exemplo para a limpeza

Coloque o arquivo de exemplo em `dados/app/ingestion/testes/exemplo_retorno_limpeza.py`. Partindo da raiz `mpe-mapping/`:

```bash
cd dados/app
python -u -m ingestion.testes.exemplo_retorno_limpeza
```

Esse comando corresponde ao exemplo fornecido. Outros arquivos já existentes em `testes/` podem ter nomes e entradas diferentes.

Faz uma coleta completa e depois exibe uma amostra: no máximo o primeiro registro de cada coleção. O objeto completo em memória não é reduzido.

O que aparece na variável `exemplos` é uma amostra para leitura. A limpeza deve usar `dados`, que contém o retorno completo. Não use aquela amostra como entrada de uma análise municipal completa.

## 18. Resultado que foi conferido em Acaraú

O novo fluxo foi testado reproduzindo as respostas a partir da coleta anterior de Acaraú: orçamento de 2025, referências de janeiro/2025 a setembro/2026, sem Câmara e com os sete elementos selecionados. Não foi uma nova coleta completa ao vivo. Os documentos foram comparados por conteúdo e multiplicidade com o mesmo recorte da base anterior, além da conferência dos vínculos e totais. Nesse teste:

| Coleção | Quantidade observada |
|---|---:|
| Empenhos | 4.791 |
| Pagamentos | 8.158 |
| Estornos | 2 |
| Órgãos | 14 |
| Unidades orçamentárias | 24 |
| Empresas | 306 |
| Pendências cadastrais | 0 |

Os cadastros também foram reutilizados apenas nesse teste interno; a ingestão normal consulta o OpenCNPJ para cada CNPJ único do recorte. Os três módulos de coleta e o exemplo não têm cache nem gravam dados. Quantidades e tempos podem mudar quando a fonte ou os parâmetros mudam.

Uma análise separada dos documentos retornados manteve os seguintes valores ME da conferência anterior. Esses cálculos foram feitos no teste de regressão; os módulos de ingestão não calculam esses totais:

| Elemento | Valor ME |
|---|---:|
| 39 | R$ 13.023.044,13 |
| 30 | R$ 2.665.830,67 |
| 51 | R$ 6.920.121,87 |
| 52 | R$ 490.062,45 |
| 32 | R$ 284.931,90 |
| 40 | R$ 0,00 |
| 35 | R$ 881.880,06 |
| **Total** | **R$ 24.265.871,08** |

Na conferência financeira anterior, o resultado envolveu 155 CNPJs ME únicos e 2.086 pagamentos considerados. Uma empresa pode aparecer em vários elementos, portanto não some as contagens de empresas por elemento para obter o total de CNPJs únicos.

Esses números documentam a execução conferida, não comprovam porte histórico em 2025 e não substituem uma nova conciliação caso os dados ou os critérios mudem. Igualdade de quantidades, isoladamente, também não prova igualdade de conteúdo.

## 19. Outros municípios, anos e execuções

Use os parâmetros para mudar o município e o orçamento. Informe o ano do orçamento explicitamente, principalmente se as referências de pagamento avançarem para o ano seguinte.

```python
for codigo in ("004", "010"):
    dados_do_municipio = buscar_dados(
        codigo, "20250101", "20260930",
        ano_orcamento=2025, workers=1, workers_cnpj=2,
    )
    print(codigo, len(dados_do_municipio["pagamentos"]))
    # A limpeza recebe dados_do_municipio antes de avançar para o próximo lote.
```

Cada execução consulta seus próprios cadastros de órgãos e unidades e seus próprios CNPJs. Não aplique códigos fixos de órgão ou os totais de Acaraú aos demais municípios.

Para muitos municípios e anos, organize o processamento por lotes definidos e trate cada retorno. O sucesso de Acaraú é uma evidência desse recorte; os limites e os dados dos demais precisam ser acompanhados.

**Não há checkpoint, cache em disco, exportação JSON automática ou persistência no banco nesta versão.** Se o processo terminar ou for interrompido, os dados em memória não permanecem disponíveis. Uma nova execução faz as consultas de novo. Qualquer salvamento dos dados limpos pertence à integração posterior.

## 20. Dúvidas e erros frequentes

| Situação | Interpretação/ação |
|---|---|
| `ModuleNotFoundError: ingestion` | Na raiz `mpe-mapping/`, entre em `dados/app/` e execute o consumidor com `python -m ...`. Não execute o arquivo aninhado pelo caminho direto. |
| `No module named ingestion.testes.exemplo_retorno_limpeza` | Confira se o exemplo foi colocado em `dados/app/ingestion/testes/` com esse nome. A imagem confirma a pasta, mas não seus arquivos internos. |
| `ModuleNotFoundError: requests` | Instale as dependências no mesmo ambiente Python usado na execução. |
| Ano informado como `202500` | Use `ano_orcamento=2025`; o cliente faz a conversão. |
| Nenhuma mensagem de exemplo logo ao iniciar | O arquivo só imprime as amostras depois da coleta. Use `python -u` para acompanhar os logs sem buffering. |
| Mensagem de falha com nova tentativa | Ainda não é necessariamente uma falha final. Aguarde sucesso ou exceção final. |
| Exceção de limite por unidade | A consulta não ficou comprovadamente abaixo do limite; não apresente a coleta como concluída. |
| `Documento sem empenho correspondente` | Não foi possível determinar o vínculo e o recorte CNPJ; revise a coleta e as referências. Não associe somente pelo número. |
| Cadastro não encontrado/timeout | O documento financeiro permanece; o cadastro fica pendente. |
| Empresa tem “ME” no nome, mas porte Demais | O nome não deve prevalecer sobre o campo cadastral de porte. |
| Lista vazia de elementos | Informe ao menos um elemento ou use `None` para todos. |
| Câmara não identificada no cadastro | A coleta interrompe; revise município, exercício e tipo de unidade antes de prosseguir. |
| Natureza inválida ao selecionar elemento | Não é possível determinar o recorte com segurança; revise o documento. |
| Total difere do teste anterior | Confira período, orçamento, órgãos, estornos, duplicidades e cadastros. A diferença sozinha não identifica a causa. |
| Unidade aparece como `"01  "` | O campo bruto tem espaços; normalize na chave de trabalho, sem transformá-lo em inteiro. |
| Não existem `itens` ou `dotacoes` no retorno | O contrato foi alterado para documentos financeiros. Use `empenhos`, `pagamentos` e os vínculos descritos aqui. |
| Primeiros registros não se relacionam | As listas não estão alinhadas por posição. Use as chaves compostas. |

## 21. Referências de implementação

O comportamento documentado corresponde aos módulos fornecidos `ingestao.py`, `tce.py` e `opencnpj.py`, agora localizados em `dados/app/ingestion/`, e ao exemplo de consumo. A estrutura do repositório foi ajustada conforme a imagem enviada; não foi feita uma inspeção do conteúdo do `pncp.py`, dos testes recolhidos ou dos demais módulos do repositório. A integração com esses módulos deve seguir o contrato de sete coleções descrito aqui. Se as assinaturas ou regras mudarem, este README também deve ser atualizado.

Documentação do cliente HTTP usado:

- [Requests: sessões e reutilização de conexões](https://requests.readthedocs.io/en/latest/user/advanced/).
- [Requests: respostas, erros e timeouts](https://requests.readthedocs.io/en/latest/user/quickstart/).

Os endpoints documentados acima são as fontes de integração. O README não consulta ou altera o banco de dados e não define um esquema de persistência para a equipe.

## Base local do CNPJ (dados abertos da Receita Federal)

O OpenCNPJ limita as consultas por IP (HTTP 429). Para não depender dele, `cnpj_local.py` importa o cadastro de CNPJ publicado pela Receita para a tabela `cnpj_rfb` (só as UFs escolhidas, padrão CE). `buscar_dados` consulta essa tabela primeiro e só chama o OpenCNPJ para os CNPJs que não estão nela (outras UFs, empresas abertas depois do mês importado). Se a tabela não existir ou estiver vazia, tudo segue pelo OpenCNPJ, como antes.

Importar ou atualizar (baixa cerca de 7 GB em pasta temporária, apagada ao fim; a tabela é substituída numa única transação). Rode em `dados/`, depois de `alembic upgrade head`:

```bash
python -m app.ingestion.cnpj_local                     # mês mais recente, UF CE
python -m app.ingestion.cnpj_local --mes 2026-10 --uf CE --uf PI
```

A Receita publica um mês novo por vez; reimporte quando quiser o cadastro mais atual. O mês usado fica em `referencia_base_cadastral` de cada empresa e a origem em `fonte_cadastral` (`rfb_local:AAAA-MM`). Como no OpenCNPJ, a situação e o porte são os do mês da base, não os da data do pagamento.
