# Poder Público e Gestor Público — 07/10/2026

## Estrutura preservada

Referência: arquivo atlas_frontend_landing_ajustes_detalhes_hero.tar.gz, especialmente features/analytics/components/modulo-analitico.tsx e shared/filtros-analiticos.tsx. O módulo público mantém a barra de filtros, três cards e gráficos de barras/pizza lado a lado (proporção 1,5:1 no desktop). O título “Analítico de compras públicas” não é exibido.

Após a orientação mais recente, a interface gratuita contém somente Município e Ano, agrupados, com Aplicar filtros e Limpar. Consulta um único ano por vez. Os limites de ano são iguais apenas no adaptador do backend; não aparecem como dois campos na interface pública.

## Dados reais

Rotas utilizadas, relativas a /api/v1:
- GET /dashboard/municipios
- GET /dashboard/graficos/valor-por-porte
- GET /dashboard/graficos/empresas-por-porte
- GET /dashboard/analise/mensal (aprofundamento do assinante)
- GET /dashboard/analise/municipio (aprofundamento do assinante)

As duas rotas de gráficos foram verificadas no serviço publicado. Elas devolvem figuras Plotly com vetores numéricos binários em base64 (dtype/bdata). O adaptador valida e decodifica as séries e usa os componentes gráficos já instalados no frontend. Layout e código arbitrário da figura não são executados.

Diferentemente de /analise/porte, que agrega MPE, essas rotas de gráficos distinguem ME, EPP, DEMAIS e NÃO INFORMADO. O valor total empenhado soma todas as categorias. O valor ME + EPP soma exclusivamente essas duas categorias. Percentual MPE significa a participação de ME + EPP na quantidade de empresas; a participação financeira aparece na descrição do card monetário. Não se convertem itens ou licitações em contagens de empresas. Erros não viram zero, e respostas vazias válidas geram estado sem dados.

Os snapshots docs/public-graficos-valor-por-porte.json e docs/public-graficos-empresas-por-porte.json servem somente aos testes de contrato; nunca são fallback da interface.

## Assinatura e autorização

Acesso gratuito: três indicadores, dois gráficos básicos, município e ano único. Exportar e recursos adicionais permanecem visíveis. A tentativa abre modal acessível, com Ver plano, Continuar consultando, fechamento por Escape e retorno de foco.

Gestor assinante: município e intervalo inicial/final (ou todo período), os indicadores por porte, evolução mensal com meses/itens, gráfico territorial, tabela por município e exportação CSV completa. Apenas as rotas acima são utilizadas. Não foram adicionados módulos de negócio ou endpoints externos.

features/billing/gestor-access.ts separa perfil de assinatura. O adaptador em server/gestor-access.ts verifica sessão no servidor. Enquanto não existe endpoint de assinatura, contas reais recebem status desconhecido e não são liberadas automaticamente. No modo de testes explicitamente habilitado, somente a conta fixa gestor@atlas.com (id 1) simula assinatura ativa. A tela identifica ASSINATURA SIMULADA. Empresa e Administrador não recebem a permissão.

A autorização é conferida nas páginas e nas ações servidoras de análises avançadas/exportação; esconder um botão não é o controle de acesso. A origem do backend continua tendo suas próprias rotas públicas; a regra premium aqui protege a experiência e as ações do frontend. A verificação real de assinatura deverá ser conectada quando o backend publicar o contrato.

## Exportação

O CSV é produzido pelo frontend no servidor a partir das rotas confirmadas, após verificar a assinatura. Não há endpoint de exportação inventado. Na área assinante, inclui porte, empresas, evolução mensal e distribuição territorial, com município/período e unidades. Se qualquer consulta necessária falhar, nenhum arquivo parcial é entregue. Valores que poderiam ser interpretados como fórmulas são neutralizados; arquivo UTF-8 com BOM e separador ponto e vírgula.

## Verificação

53 testes aprovados: contratos reais, vetores binários, dados vazios/inválidos, filtro anual/intervalo, papéis, assinatura, recusa de exportação sem chamadas à origem, séries exportadas e tratamento de falhas. Build de produção e TypeScript aprovados durante a implementação. Houve timeouts reais da fonte; as telas mantêm tentativas por seção sem substituir os dados por mocks.

Exemplo AQUIRAZ/2025: 118 empresas, 82 ME + EPP e R$ 307.481.122,91 no total. A consulta de todos os municípios/2025 exibiu R$ 2.016.978.604,57, 76,7% de empresas MPE e R$ 872.766.574,85 para ME + EPP.

Nenhuma publicação remota ou alteração no backend.

Validação final: build de produção concluído (31 rotas), TypeScript e ESLint sem erros. Consulta gratuita e modal conferidos em 390 px sem transbordamento horizontal; intervalo 2024–2025 aplicado na área do Gestor. O layout e as chamadas premium verificam assinatura no servidor. Capturas em screenshots/atlas-poder-publico.jpg, atlas-exportacao-premium.jpg e atlas-gestor-premium.jpg.

Exportação completa confirmada no build de produção local: a ação retornou CSV e a interface confirmou o início do download. Evidência adicional: screenshots/atlas-gestor-exportacao.jpg. O servidor temporário de validação na porta 3002 foi encerrado; a prévia de desenvolvimento continua na porta 3000.
