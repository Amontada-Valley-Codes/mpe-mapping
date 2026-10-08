# Comparação municipal e hierarquia do Gestor — 08/10/2026

## Escopo da comparação
Modo explícito de Análise individual ou Comparação entre municípios em Visão geral, Evolução, Origem e Natureza das despesas. Seleção entre 2 e 4 códigos únicos, validada também no servidor.
Diagnóstico e Distribuição territorial preservam consulta individual/consolidada existente. Poder Público gratuito permanece com um município e um ano.

O DTO real aceita somente municipio_codigo (string), ano_inicio e ano_fim. Por isso a comparação faz uma consulta por município, com o mesmo período, sem enviar listas, parâmetros novos ou endpoints inventados.
As requisições são limitadas a dois municípios em paralelo. React Query reutiliza o resultado da seleção/período durante dois minutos; trocar o indicador não refaz chamadas.

## Dados
- Visão geral: valor-por-porte + empresas-por-porte. Valor total, ME+EPP, participação financeira, empresas vencedoras e participação de empresas ME+EPP.
- Evolução: analise/mensal + analise/mpe-anual. Valor mensal e participação financeira MPE anual.
- Origem: analise/origem. Valor e percentual por município/UF do fornecedor.
- Natureza: analise/natureza. Valor e percentual por natureza, identificados como valores das dotações da fonte.

Participação financeira = valor ME+EPP / valor total de cada município.
Participação de empresas = quantidade ME+EPP / total de empresas vencedoras de cada município.
Nenhuma razão utiliza a soma dos municípios como denominador. Empresas presentes em mais de um município não são somadas para produzir suposto total único.

Séries temporais alinhadas por mês/ano. Lacunas intermediárias são null, não zero, e interrompem linhas.
Origem e Natureza exibem até 8 categorias no gráfico, selecionadas por maior valor observado do indicador. A tabela e o CSV preservam todas as categorias retornadas.
Falha parcial identifica os municípios indisponíveis e mantém os demais visíveis, sem ranking artificial. Exportação completa é recusada enquanto qualquer município falhar.

## Interface
- Abas horizontais removidas. Sidebar permanece única navegação de seções, com item ativo e aria-current.
- Breadcrumb preservado.
- Título próximo dos filtros; alerta de teste discreto e sem ASSINATURA SIMULADA no destaque.
- Escopo aplicado reúne modo, período e nomes selecionados, ao lado da exportação da seção/comparação.
- Cards proporcionais à quantidade selecionada.
- Recursos individuais aparecem diretamente, carregando ao entrar em exibição via IntersectionObserver. Sem botões Explorar/Recolher nos blocos.
- Análise geral exibe sua síntese por porte. Tabela por porte e gráfico adicional de contagens redundantes não são duplicados na página; rotas e exportação permanecem disponíveis.
- Ano final agora restaura o valor efetivamente aplicado ao navegar.
- Ajustes de espaçamento e aviso restritos ao Gestor; demais áreas preservadas.

## Código
comparison-contracts.ts: limites, indicadores, alinhamento e formatação.
api/comparison.ts: autorização, validação, consultas reais e normalização por município.
hooks/useMunicipalComparison.ts: cache e estados.
MunicipalComparison.tsx e ComparisonChart.tsx: indicadores, gráfico e tabela.
api/export-comparison.ts e comparison-csv.ts: CSV autenticado com códigos, período, unidades e proteção contra fórmulas.

## Verificação
74 testes aprovados; TypeScript e build aprovados (34 rotas); ESLint das alterações aprovado.
Navegador:
- Mínimo de dois e bloqueio do quinto município.
- Aquiraz e Aracati / 2025: valores R$ 307.481.122,91 e R$ 79.025.910,78; participação financeira ME+EPP 9,13% e 25,91%; participação de empresas 69,49% e 71,01%.
- CSV comparativo confirmou geração.
- Evolução 2023–2024 preservou seleção e ambos os anos, mostrando séries reais e lacunas sem zeros.
- Diagnóstico não apresenta seletor de comparação.
- Captura principal em docs/screenshots/atlas-comparacao-municipios.png.

A comparação usa somente dados reais. A autenticação/assinatura temporária autorizada anteriormente permanece centralizada na camada existente.

Verificação adicional: comparação de Origem carregou valores reais de Aquiraz e Aracati, com oito categorias no gráfico e tabela completa. Retorno à análise individual preservou 2023–2024. Em viewport de 390 px, largura do documento de 375 px, sem overflow horizontal.
