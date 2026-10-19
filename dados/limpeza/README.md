MPE Mapping — Como executar a limpeza
Este guia explica como executar o pipeline de limpeza de dados do TCE-CE, OpenCNPJ e PNCP.
Pré-requisitos
- Python instalado e acessível pelo terminal;
- Git, caso vá clonar o projeto;
- Dependências do repositório instaladas;
- Conexão com a internet para consultar as APIs.
1. Obter o projeto
No terminal do VS Code (PowerShell):
git clone https://github.com/ValdianoRocha/mpe-mapping.git
cd mpe-mapping
Use a branch que contenha as alterações de limpeza aprovadas pela equipe. Por exemplo, se estiverem na branch apresentacao:
git switch apresentacao
git pull origin apresentacao
A versão corrigida precisa ter sido enviada ao GitHub antes que outra pessoa possa obtê-la.

2. Preparar o ambiente
Na raiz do repositório:
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
cd dados
O comando pip install pressupõe que requirements.txt esteja na raiz do repositório. Se o PowerShell bloquear a ativação, é possível usar o Python da .venv diretamente.
3. Executar a limpeza com filtros
A partir da pasta dados/, execute diretamente o módulo existente, sem precisar criar teste_limpeza.py:
python -m limpeza.dependencias --atualizar --municipio-tce 022 --inicio 20260101 --fim 20260131 --modalidade 6 --uf CE
O comando consulta as APIs, executa a limpeza, valida os relacionamentos e imprime o relatório. Na versão atual, a opção --atualizar também atualiza o cache de dados brutos.
Para consultar outro município do TCE, altere --municipio-tce. Para consultar outro período, altere --inicio e --fim (formato AAAAMMDD).
Filtros principais
Argumento	Finalidade
--municipio-tce	Código do município usado pela API do TCE-CE
--inicio e --fim	Datas da consulta no formato AAAAMMDD
--modalidade	Código de modalidade PNCP
--uf	Filtra o PNCP por UF; por exemplo, CE


A função Python descrita na próxima seção também aceita codigo_municipio_ibge (código IBGE de 7 dígitos) e limite_paginas. Consulte a ajuda da versão instalada do módulo para verificar quais opções estão disponíveis na interface de linha de comando.
Atenção: --municipio-tce 022 filtra a consulta ao TCE, mas --uf CE consulta o PNCP em todo o estado. Para restringir o PNCP ao mesmo município, passe o código IBGE correspondente ao chamar a função Python.
4. Integrar com outro código Python
Se o backend quiser chamar a limpeza diretamente, use, a partir da pasta dados:
from limpeza.dependencias import executar_com_filtros

dados_limpos, relatorio = executar_com_filtros(
    codigo_municipio="022",
    data_inicio="20260101",
    data_fim="20260131",
    modalidade=6,
    uf="CE",
    limite_paginas=1,
)
A função retorna os dados preparados para a etapa de persistência e o relatório de validação. Ela também imprime o relatório no terminal. A integração com a interface deve passar os filtros escolhidos pelo usuário como argumentos.
5. Entender os resultados
O relatório mostra quantidades antes/depois da limpeza, classificação MPE, totais financeiros, campos em branco, alertas e relacionamentos sem correspondência.
- Um item sem empresa pode indicar CNPJ ausente/inválido ou empresa não encontrada na consulta.
- Uma dotação sem item pode ocorrer quando a API do TCE não retorna itens correspondentes no período consultado.
- Pronto para persistência: SIM significa que os critérios atuais de validação TCE/OpenCNPJ foram atendidos; não significa que não existam alertas.
- O fluxo atual não envia os dados ao Supabase. A persistência do PNCP também não está implementada neste fluxo.
- A ingestão do PNCP pode filtrar dados ou duplicatas antes de chegarem à limpeza; portanto, zero alertas na limpeza não significa ausência de problemas na origem.
6. Executar os testes
A partir da pasta dados/:
Teste de limpeza do PNCP com dados de exemplo:
python -m limpeza.teste_limpar_pncp
Teste de integração do PNCP com consulta real à API:
python -m limpeza.teste_integracao_pncp
O teste de integração requer internet e pode retornar quantidades diferentes em consultas futuras. Esses arquivos devem estar presentes na versão entregue do repositório.
Teste rápido com listas vazias (sem consultar APIs):
python -c "from limpeza.dependencias import executar_pipeline; executar_pipeline({'itens': [], 'dotacoes': [], 'empresas': [], 'pncp': []})"
A ausência de filtros nesse teste não significa que um cache esteja sendo utilizado.
7. Antes de entregar
Confirme que os arquivos corrigidos estão na branch combinada, que as dependências foram instaladas e que a execução foi testada com dados reais.
Os avisos encontrados no município TCE 022 em janeiro de 2026 foram investigados: um item tinha documento não reconhecido como CNPJ convencional, e uma dotação não tinha item correspondente entre os dados brutos retornados para aquele período.
Não inclua a pasta dados/cache/ no commit, a menos que a equipe tenha combinado versionar dados de exemplo.