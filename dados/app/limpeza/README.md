Limpeza de despesas municipais
Este módulo trata o retorno da nova ingestão do TCE-CE e do
OpenCNPJ: empenhos, pagamentos, estornos, órgãos, unidades
orçamentárias, empresas e pendências cadastrais.

O fluxo atual de ingestão não utiliza o PNCP.
Como executar a limpeza atualmente
A limpeza está implementada e pode ser executada manualmente sobre uma
amostra JSON. Os testes locais passaram com unittest e pytest. A ligação
automática entre ingestão, limpeza e banco, a execução no CI e os testes
no PostgreSQL foram assumidos pelo responsável pelos fluxos.

A execução manual descrita aqui não grava no banco. A execução do fluxo
completo por um único comando ou endpoint depende da integração do LIM-13.
Não é necessário executar cada módulo de limpeza separadamente.
1. Preparar o ambiente e as dependências
No Windows/PowerShell, abra o terminal na raiz de mpe-mapping.
Se ainda não existir um ambiente virtual, crie um:
python -m venv .venv
Ative o ambiente e entre na pasta dados:
.\.venv\Scripts\Activate.ps1
cd .\dados
python -m pip install -r requirements.txt
Se o projeto já tem um ambiente virtual ativo, use esse ambiente e apenas
confirme que está na pasta dados. Não é necessário criar outro.
O código usa módulos da biblioteca padrão, como decimal, datetime,
hashlib, json e unittest. As dependências externas de ingestão e banco
estão em dados/requirements.txt, incluindo requests, SQLAlchemy,
psycopg2-binary, python-dotenv e Alembic.

O requirements.txt recebido com a atualização do banco não contém pytest.
Se não houver um arquivo de dependências de desenvolvimento que já o
instale, instale-o no ambiente virtual para executar a suíte com pytest:
python -m pip install pytest
python -m pytest --version
A versão exata de pytest usada nas execuções locais não foi registrada
neste documento. Ela deve ser fixada no arquivo de dependências de testes
ou na configuração do CI para uma instalação reproduzível. Não substitua
o requirements.txt inteiro por um pip freeze de outro ambiente.

Os módulos locais app e tests são fornecidos pelo repositório; não devem
ser instalados como pacotes de mesmo nome do PyPI. Execute os comandos
abaixo a partir de dados para que os imports resolvam corretamente.
2. Executar os testes da limpeza
python -m unittest discover -s tests/limpeza -v
Ou com pytest:
python -m pytest --noconftest tests/limpeza -q
Resultado local registrado: 65 testes aprovados; a execução com pytest
também informou 30 subtestes aprovados. Esses testes usam dados sintéticos
e persistência simulada; não consultam as APIs nem o PostgreSQL.
O --noconftest evita carregar a configuração dos testes de banco da equipe.
Não use esse resultado como comprovação dos testes de integração.
3. Coletar um mês para validação manual
Exemplo: Acaraú (código TCE 004), referência março/2025, orçamento 2025:
python -m tests.limpeza.coletar_amostra_real --municipio 004 --ano 2025 --mes 3 --ano-orcamento 2025
O coletor consulta as APIs TCE-CE e OpenCNPJ. Usa os sete elementos de
despesa da constante da limpeza e salva um arquivo novo em dados/cache.
No final, imprime as quantidades e o caminho exato do arquivo gerado.
Os arquivos existentes são preservados. Nenhum dado é gravado no banco.

Os argumentos significam:
Argumento	Significado
--municipio	Código TCE do município, com três dígitos
--ano	Ano da referência documental
--mes	Mês da referência documental, de 1 a 12
--ano-orcamento	Exercício orçamentário dos documentos


Informe --ano-orcamento explicitamente: o padrão atual do coletor é 2025,
mesmo quando --ano recebe outro ano. O município padrão é 004.
A disponibilidade dos dados depende da API; a escolha do período não
garante documentos nem estornos dentro dos elementos selecionados.

Exemplo para referência janeiro/2026 e orçamento 2026:
python -m tests.limpeza.coletar_amostra_real --municipio 004 --ano 2026 --mes 1 --ano-orcamento 2026
Exemplo para referência janeiro/2026 e orçamento anterior, de 2025:
python -m tests.limpeza.coletar_amostra_real --municipio 004 --ano 2026 --mes 1 --ano-orcamento 2025
Ano do orçamento e referência documental são informações distintas.
Para permitir os vínculos, a ingestão pode trazer empenhos de meses
anteriores, enquanto pagamentos e estornos da carga pertencem à referência
consultada. O período não é um filtro diário sobre a data do pagamento.
4. Executar a limpeza da amostra salva
Use o nome exato impresso pelo coletor. No comando abaixo,
NOME_DO_ARQUIVO é um marcador que deve ser substituído:
python -m tests.limpeza.validar_amostra_real --arquivo "cache/NOME_DO_ARQUIVO.json"
Exemplo executado com a amostra de janeiro disponível no ambiente local:
python -m tests.limpeza.validar_amostra_real --arquivo "cache/nova_ingestao_004_202501_20261028_002923_869294.json"
O validador lê o arquivo, executa a limpeza, valida os relacionamentos e,
se a limpeza for aprovada, confere a preparação para as tabelas do banco.
Ele salva um novo relatório JSON e mostra o resultado no terminal.
Não consulta APIs, não modifica a amostra e não grava no PostgreSQL.

Os arquivos de cache não acompanham a entrega no Git. Outra pessoa precisa
coletar sua própria amostra ou receber um arquivo separado, e ajustar o
caminho do comando. Os nomes com timestamps acima não existem
automaticamente em outra cópia do repositório.
5. Interpretar o resultado no terminal
Saída	Interpretação
Documentos de apoio recebidos	Quantidade de estornos fornecidos como evidência separada
Aprovado na limpeza	Resultado das regras e dos relacionamentos
Preparação aprovada	Conversão para colunas, tipos e limites do banco
Contagens limpas	Quantidades das sete coleções do lote
Totais	Empenhado, pago bruto, estornado e líquido dos documentos do lote
Relacionamentos	Contagens e amostras de vínculos ausentes ou contexto inválido
Eventos	Rejeições, divergências e informações, com indicação de bloqueio
Verificação da preparação	Aprovação, contagens por tabela ou erro
Relatório salvo em	Caminho do relatório completo em JSON


True indica aprovação daquela etapa; False indica reprovação.
Eventos vazios significam que não foram registrados eventos na execução.
Um evento informativo não bloqueante, como uso de apoio de outra
referência, pode aparecer em um lote aprovado.

O script termina com código 0 quando limpeza e preparação passam, e 1
quando há reprovação nessas verificações. Erros de leitura ou execução
também interrompem o comando e precisam ser investigados.

Preparação aprovada não significa que houve INSERT, commit ou teste de
rollback. pronto_para_persistencia continua falso nesse diagnóstico,
porque o script não executa a integração no PostgreSQL.
6. Validar uma amostra com estorno de outra referência
O arquivo de apoio deve conter uma lista JSON de documentos brutos de
estorno, no formato esperado pela limpeza. Ele precisa ser fornecido
explicitamente; o validador offline não busca documentos ausentes.

Exemplo executado no ambiente local, usando abril e o documento de outubro:
python -m tests.limpeza.validar_amostra_real --arquivo "cache/nova_ingestao_004_202504_20261028_145853_942355.json" --estornos-apoio "cache/estornos_apoio_004_202504_ref202510_20261028_175219_632506.json"
O documento de apoio é validado e registrado no diagnóstico. Não vira
um estorno da carga de abril. Estado e documento divergentes continuam
bloqueantes. Não acrescente documentos de outro mês à coleção principal
para contornar a validação da referência do lote.

O script de amostra aceita --estornos-apoio. Os contextos
pagamentos_existentes e pais_existentes são argumentos Python do pipeline;
o script não oferece argumentos de terminal para esses dois contextos.
7. Chamar o pipeline pelos serviços
O ponto de entrada público é executar_pipeline. Exemplo de simulação,
com os dados já obtidos pela ingestão:
from app.limpeza.constantes import ELEMENTOS_DESPESA
from app.limpeza.dependencias import executar_pipeline

parametros = {
    "codigo_municipio": "004",
    "ano_orcamento": 2025,
    "data_inicio": "20250301",
    "data_fim": "20250331",
    "elementos_despesa": list(ELEMENTOS_DESPESA),
}

resultado = executar_pipeline(
    dados_brutos,
    parametros=parametros,
    simular=True,
)
Neste exemplo, dados_brutos deve ser substituído pelo dicionário de sete
coleções retornado pela ingestão. A simulação do pipeline valida o domínio,
mas não chama a preparação do adaptador nem grava. Para conferir também
a preparação sem banco, use o validador de amostra descrito acima.
O retorno público contém relatorio e contagens_gravadas.

A integração para gravação deve iniciar o controle do mês antes da chamada
e fornecer o adaptador de persistência. Exemplo de contrato para o serviço,
não de uma carga já validada em produção:
from app.limpeza.dependencias import executar_pipeline
from app.limpeza.persistencia import PersistenciaBanco

# Pré-condição: controle do município/mês iniciado pelo serviço.
# controle contém codigo_municipio, ano, mes e status de finalização.
resultado = executar_pipeline(
    dados_brutos,
    parametros=parametros,
    persistencia=PersistenciaBanco(controle),
)
Status de finalização aceitos pelo adaptador: concluido, parcial e sem_dados.
A integração também pode fornecer estornos_apoio, pagamentos_existentes e
pais_existentes, conforme os contratos detalhados neste README.

A obtenção desses contextos, a conversão dos nomes das colunas do banco,
o controle de ingestão e a consistência transacional cabem à integração.
A limpeza não consulta automaticamente APIs nem banco para completar pais.
A configuração de conexão e as migrações seguem a documentação do banco;
não são necessárias para rodar a validação offline das amostras.
8. Responsabilidades e estado da entrega
A implementação da limpeza, seus testes locais e os scripts de validação
foram preparados para integração e revisão da equipe.

Conforme alinhado, o responsável pelos fluxos assumiu:
- LIM-13: conectar fluxo_service.py e fluxo_ingestao.py ao novo pipeline.
- Consultar e fornecer os contextos existentes necessários à conciliação.
- Integrar controle, persistência, atualização de views e invalidação de cache.
- Executar a suíte no CI.
- Validar no PostgreSQL de testes gravação, totais e rollback, com o ambiente
  previsto no BD-15 e os testes do LIM-14.
Essas etapas não estão aprovadas apenas porque os testes locais passaram.
A retirada do legado do LIM-16 permanece condicionada ao aceite do novo fluxo.
Cache, amostras brutas e ZIPs locais não devem entrar no commit da entrega.
Fluxo
Ingestão → limpeza → validação → preparação → persistência.

Análise, gráficos e KPIs devem consultar o banco.
O pipeline público retorna somente relatório e contagens gravadas,
sem entregar os registros limpos para esses módulos.
Entrada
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
Referências de tempo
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

Pagamentos e estornos destinados à carga devem ter a mesma referência
documental do lote. Diferenças geram referencia_fora_do_lote, bloqueante.
Documentos de apoio e pagamentos existentes são contexto separado;
não são incluídos como documentos do mês atual.
Normalização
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
Naturezas de despesa
O código completo deve conter oito dígitos.
O elemento é extraído por codigo_elemento_despesa[4:6].
Elemento	Categoria
30	Material de consumo
32	Distribuição gratuita
35	Consultoria
39	Outros serviços PJ
40	TIC PJ
51	Obras e instalações
52	Equipamentos e material permanente


Elemento fora da lista permanece como OUTRA e é reportado.
Natureza inválida gera rejeição com motivo.

A limpeza não repete a exclusão da Câmara, realizada pela ingestão.
Identidades e duplicidades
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
estorno. Um vínculo real entre pagamento e estorno foi validado;
a unicidade dessa identidade para todos os casos da fonte ainda depende
de confirmação e de amostras adicionais.

Documentos com mesma identidade e conteúdo normalizado equivalente
contam uma vez. Nos documentos financeiros, diferenças apenas na
referência documental não geram uma nova despesa; mantém-se a
maior referência válida.

Diferenças nos demais campos preservados geram conflito e
interrompem o lote. Documentos financeiros não são deduplicados
apenas por CNPJ, e não há vínculo por posição nas listas.
Empresas e pendências cadastrais são organizadas por CNPJ.
Pagamentos e estornos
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

A conciliação aceita documentos de apoio e pagamentos existentes
fornecidos explicitamente, conforme os contratos descritos abaixo.
O fornecimento desse contexto pelos serviços e sua validação contra
o PostgreSQL continuam pendentes de integração.
Empresas e pendências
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
Nas amostras reais foram observados S, N e ausência de valor para MEI.
Esses exemplos foram reconhecidos; outros formatos da fonte continuam
sujeitos à conferência, sem interpretação por presunção.

O cadastro preserva as informações disponíveis, incluindo CNAE,
município, UF, início de atividade, status e momento da consulta.

Somente campos explicitamente identificados como codigo_ibge ou
codigo_municipio_ibge são usados para preencher o IBGE.
Não se presume equivalência com o código municipal TCE.

Pendências são organizadas por CNPJ. Cadastros sem sucesso recebem
pendência quando ela não veio na entrada.

O porte representa o cadastro atual, não o porte histórico na data
da despesa.
Relacionamentos
São conferidos:
- Pagamento → empenho.
- Empenho → empresa.
- Empenho → órgão e unidade.
- Unidade → órgão.
- Estorno → pagamento.
- Pendência → empresa.
O vínculo estorno → pagamento pode ser resolvido com o contexto
pagamentos_existentes. ID ou chave inválida é reportado e bloqueia o lote.

O argumento pais_existentes permite fornecer empenhos, empresas,
órgãos e unidades já armazenados, no formato da limpeza. Esses pais
resolvem os demais vínculos e permitem classificar os pagamentos.
Não entram na carga nem aumentam os totais dos documentos do lote.

O suporte foi testado com contexto sintético. A limpeza não verifica
diretamente a existência dos registros no banco; a integração deve
consultá-los e fornecer dados consistentes com a transação.

Órgãos e unidades são identificados incluindo município e exercício.
A chave da unidade também inclui o órgão.
Relatório e bloqueios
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
- Referência de pagamento ou estorno da carga diferente do mês do lote.
- Contexto de pagamento existente inválido ou conflitante.
- Pagamento existente que ainda exige atualização da marca estornado.
- Conflitos cadastrais identificados como bloqueantes.
Falha na preparação também bloqueia a gravação e envia somente
o relatório de falha à persistência.

Se registros ou totais excederem Numeric(15,2), os totais ficam
apenas em totais_diagnosticos no JSON. Os campos monetários
resumidos ficam nulos no relatório de falha.
Preparação para o banco
preparar_banco.py projeta somente as colunas das sete tabelas reais.
MAPEAMENTO documenta cada coluna de destino e seu campo de origem.

Em analise_ingestao.py, os campos brutos são classificados por finalidade:
- uteis: origem de valores persistidos, após as transformações necessárias.
- validacao: campos usados nas chaves e conferências dos documentos.
- diagnostico: informações de rastreabilidade sem coluna de destino.
- descartaveis: campos sem destino na carga, acompanhados de justificativa.
O relatório estrutural apresenta essas finalidades e continua contando
campos ausentes e novos em todas as coleções. Os grupos não definem,
por si só, obrigatoriedade nem bloqueiam a carga. A validação dos campos
obrigatórios continua nos módulos de limpeza e preparação.

Principais mudanças de nomes:
Origem na limpeza	Destino
numero_documento_negociante	empenhos.cnpj
codigo_elemento_despesa	empenhos.codigo_natureza
elemento_despesa	empenhos.elemento
data_estorno	estornos.data_estorno_pagamento
pendencias	pendencias_cadastrais


As demais correspondências estão explicitadas em MAPEAMENTO.

IDs e referências são preservados. Valores financeiros continuam
como Decimal, datas como date e códigos como texto.

Campos opcionais ausentes tornam-se None. Campos obrigatórios
ausentes interrompem a preparação. Textos que excedem os limites
de String(n) definidos nos modelos são rejeitados, nunca truncados.
LIMITES_TEXTO registra esses limites e deve acompanhar mudanças
no modelo do banco.

O limite monetário é 9999999999999.99, correspondente a Numeric(15,2).
consultado_em é convertido para datetime com fuso explícito,
sem inventar um fuso para entradas que não o informem.

categoria_despesa é utilizada no domínio e no relatório.
No modelo atual, a categoria é exposta pelo banco a partir da
natureza e das referências; não é enviada como coluna extra.
Persistência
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
Execução em simulação
A partir de dados/:
from app.limpeza.dependencias import executar_pipeline

resultado = executar_pipeline(
    dados_brutos,
    parametros=parametros,
    simular=True,
)
A simulação não grava nem chama APIs. Ela recebe dados já coletados.
Também não executa a etapa de preparação para persistência.

aprovado_na_limpeza informa a validação do domínio.
pronto_para_persistencia permanece false na simulação.
Testes locais
A partir de dados/:
python -m unittest discover -s tests/limpeza -v
Foram executados 65 testes locais com sucesso:
- 60 testes de limpeza, preparação e persistência simulada.
- 5 testes do auxiliar de pós-carga.
A suíte inclui regressões para referência documental fora do lote,
contexto de pagamento com ID ou chave inválida e limites de texto
das colunas do banco.

Os dados dos testes automatizados são sintéticos.
Os testes não representam validação financeira de um município real.

Os testes escritos com unittest também foram executados com pytest:
python -m pytest --noconftest tests/limpeza -q
Resultado local registrado: 65 passed, 30 subtests passed.
Os 30 subtestes complementam os 65 testes; não são 30 funções de teste
adicionais. A opção --noconftest isola esta execução da configuração
dos testes de banco da equipe.

A execução no CI e a validação de integração no PostgreSQL foram
assumidas pelo responsável pelos fluxos, conforme alinhamento da equipe.
Essas etapas continuam pendentes de execução e aceite, não aprovadas.
Situação e pendências
- Núcleo da limpeza implementado e testado localmente.
- Mapeamento de colunas comparado ao código dos modelos do banco.
- Relatório e adaptador de persistência implementados.
- Serviços antigos ainda não adaptados ao novo contrato.
- Auxiliar pos_carga.py criado, mas ainda não conectado aos serviços.
- Atualização de views e invalidação de cache ponta a ponta pendentes.
- Teste com PostgreSQL descartável pendente.
- Janeiro e fevereiro/2025 de Acaraú validados na limpeza e preparação.
- Abril/2025 validado com documento real de estorno de outubro como apoio.
- Sentido inverso validado com contexto sintético, sem acesso ao banco.
- Conferência de campos e formatos opcionais da fonte pendente.
- Mapa de campos organizado por persistência, validação, diagnóstico
  e descarte justificado; campos desconhecidos continuam reportados.
- Revisão e aprovação em PR pendentes.
O auxiliar de cache atua somente no processo atual. Implantação com
vários processos requer uma estratégia de invalidação compatível.

Os módulos legados limpar_itens.py e limpar_dotacoes.py permanecem
até o aceite do novo fluxo e o atendimento das dependências de LIM-16.

Esta entrega ainda não deve ser considerada pronta para produção.
Validação com dados reais
As amostras foram aprovadas nas execuções registradas durante o
desenvolvimento. Isso não equivale a auditoria independente dos totais
da API nem a um teste de persistência. A amostra de abril foi revalidada
offline após as correções de referência documental, contexto inválido,
limites de texto e mapa de campos. Janeiro e fevereiro também foram
revalidados com essas correções, sem mudanças nas contagens ou totais.
Após a ampliação de pais_existentes, janeiro foi executado novamente e
aprovado na limpeza e preparação, preservando as contagens e totais.
Não foi registrada nova execução de fevereiro e abril após essa ampliação.
Janeiro de 2025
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
Fevereiro de 2025
Acaraú, orçamento 2025, referência documental fevereiro/2025:
- 637 empenhos, 406 pagamentos e nenhum estorno no recorte.
- 14 órgãos, 24 unidades, 137 empresas e nenhuma pendência cadastral.
- Empenhado: R$ 23.536.678,23.
- Pago bruto e líquido: R$ 11.119.179,41.
- Limpeza e preparação aprovadas, sem relacionamentos órfãos
  nem eventos de erro na execução registrada.
- Nenhuma gravação no banco.
Pendências para aceite
- LIM-13: integração dos serviços, fornecimento dos contextos,
  atualização de views e invalidação do cache, assumidos pelo
  responsável pelos fluxos conforme alinhamento da equipe.
- LIM-14 e BD-15: validação no PostgreSQL de testes e execução no CI,
  assumidas pelo responsável pelos fluxos. Incluem gravação, totais,
  rollback e conferência dos registros já armazenados.
- Integração e validação no banco do estorno ligado a pagamento
  de outro mês, inclusive atualização transacional quando necessária.
- As três amostras reais foram revalidadas após as correções da revisão.
  A ampliação de pais_existentes teve testes sintéticos e nova validação
  real de janeiro; fevereiro e abril não foram reexecutados após essa
  ampliação. Isso não substitui a integração no PostgreSQL.
- Revisão e aprovação em PR pela equipe.
- LIM-16: remoção do legado somente após aceite e atendimento
  das dependências previstas no backlog.
Os testes PostgreSQL foram adiados, não considerados aprovados.
A entrega não está liberada para produção.
Conciliação com estornos de outra referência
O pipeline aceita o argumento opcional estornos_apoio: uma lista
de documentos brutos de estorno, com o mesmo formato da ingestão.

Esses documentos devem corresponder, pela chave completa, a
pagamentos presentes no lote processado. A integração dos serviços
é responsável por fornecer o apoio; a limpeza não consulta APIs
nem o banco.

Os documentos de apoio:
- São normalizados e verificados durante a conciliação.
- Preservam suas referências documentais.
- Não entram nas contagens de documentos do lote.
- Não são enviados para gravação como estornos do mês processado.
- Geram um evento informativo quando utilizados.
A ausência de documento para um pagamento marcado como estornado
continua bloqueante. Documentos de apoio órfãos, conflitantes ou
anteriores ao pagamento também impedem a aprovação.
Validação real realizada
Acaraú, orçamento 2025, referência abril/2025:
- 1.561 empenhos e 639 pagamentos.
- Um pagamento de R$ 20.506,74 conciliado com documento de
  estorno da referência outubro/2025.
- Pago bruto: R$ 7.796.924,66.
- Pago líquido: R$ 7.776.417,92.
- Limpeza e preparação aprovadas, sem gravação no PostgreSQL.
A amostra de abril foi revalidada após as correções de referência
documental, contexto inválido, limites de texto e mapa de campos.
Foram preservados 1.561 empenhos, 639 pagamentos, 14 órgãos,
24 unidades orçamentárias e 178 empresas, sem pendências cadastrais.
Todos os contadores de relacionamentos inválidos ou ausentes ficaram
em zero. O evento de conciliação com apoio foi informativo, não bloqueante.

Totais confirmados nessa execução:
- Empenhado: R$ 38.792.100,95.
- Pago bruto: R$ 7.796.924,66.
- Estornado: R$ 20.506,74.
- Pago líquido: R$ 7.776.417,92.
O documento de apoio preservou a referência 202510 e não foi incluído
na coleção de estornos destinada à carga de abril. Por isso, essa
coleção permaneceu vazia, embora um pagamento do lote estivesse
marcado como estornado e conciliado com o documento de apoio.

A preparação das sete tabelas foi aprovada. A execução foi offline,
não consultou APIs e não gravou dados no PostgreSQL.
O relatório gerado foi:
cache/validacao_nova_ingestao_004_202504_20261028_145853_942355_20261028_192731_621788.json
Pendências
- Integrar o contexto de pagamento existente: o contrato da limpeza
  está implementado e testado com dados sintéticos, mas a consulta
  e a atualização no PostgreSQL ainda não foram validadas.
- Integrar o fornecimento do contexto pelos serviços.
- Validar gravação e rollback no PostgreSQL de testes.
Pagamentos existentes como contexto
O pipeline aceita pagamentos_existentes: uma lista de pagamentos
normalizados, fornecida pela integração a partir do banco.

Cada registro deve conter:
- Os oito campos da chave de pagamento no formato da limpeza.
- id_pagamento correspondente ao hash dessa chave.
- data_referencia_doc e data_nota_pagamento.
- valor_pago.
- estado_de_estornado como inteiro 0 ou 1.
- estornado como booleano.
Esse contexto permite validar um estorno cujo pagamento está
armazenado em outro mês. Os pagamentos existentes não entram nas
coleções para gravação nem nos totais dos pagamentos do lote atual.
Assim, valor_estornado nesses totais se refere aos pagamentos do lote
marcados como estornados; não mede isoladamente o valor de todos os
documentos de estorno recebidos no mês.

A integração deve converter os nomes das colunas do banco para o
formato da limpeza. As consultas analíticas de pagamentos líquidos
não substituem a busca dos registros necessários à conciliação.

Se o pagamento existente ainda precisar ser marcado como estornado,
a limpeza bloqueia o lote com
pagamento_existente_requer_atualizacao. A atualização transacional
desse registro ainda precisa ser integrada e validada no PostgreSQL.

Os testes desse contrato usam contexto simulado; não comprovam
consulta ou atualização no banco.
Pais existentes como contexto
O argumento opcional pais_existentes recebe um dicionário com as
coleções abaixo. Coleções omitidas são consideradas vazias:
- empenhos
- empresas
- orgaos
- unidades_orcamentarias
A integração fornece registros no formato da limpeza, convertendo
os nomes das colunas do banco quando necessário. Por exemplo, o
cnpj do empenho deve ser fornecido como numero_documento_negociante,
e codigo_natureza como codigo_elemento_despesa.

contexto.py valida cópias dos registros, município e exercício para
empenhos, órgãos e unidades, e a correspondência do ID do empenho
com sua chave completa. Empresas são identificadas por CNPJ e não
são restringidas ao município do lote, pois podem ser de outra cidade.
Os validadores do domínio são reutilizados para conferir os registros.
Contexto inválido gera eventos bloqueantes; duplicidades conflitantes
interrompem a limpeza e produzem relatório de conflito.

O pipeline combina esses pais com os do lote apenas para conferir
vínculos e classificar pagamentos por natureza e porte. Havendo a
mesma identidade, o registro do lote prevalece sobre a cópia armazenada.
As contagens de entrada e saída e o total empenhado continuam sendo
calculados somente sobre os registros do lote atual.

Exemplo de chamada em simulação:
resultado = executar_pipeline(
    dados_brutos,
    parametros=parametros,
    pais_existentes={
        "empenhos": empenhos_ja_armazenados,
        "empresas": empresas_ja_armazenadas,
        "orgaos": orgaos_ja_armazenados,
        "unidades_orcamentarias": unidades_ja_armazenadas,
    },
    simular=True,
)
O contexto não substitui a integridade e a consistência transacional
do PostgreSQL. Sua consulta e integração foram atribuídas ao responsável
pelos fluxos; os testes locais não comprovam essa etapa no banco.