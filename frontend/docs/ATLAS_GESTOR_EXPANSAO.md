# Expansão do Gestor Público — 08/10/2026

## Experiência
- Seis páginas: Visão geral, Evolução, Origem, Natureza das despesas, Territorial e Diagnóstico.
- Contratações removida da navegação, dos links internos e das rotas.
- Filtros compartilhados no layout autenticado: município, ano inicial e final. Mantidos durante navegação interna; não alteram a consulta gratuita de ano único.
- Visão geral mantém os três indicadores e dois gráficos existentes. Análise geral mostra os agrupamentos retornados pela fonte em detalhamentos recolhíveis.
- Séries mensais/territoriais carregam somente em suas páginas. Novos gráficos carregam ao expandir. React Query mantém cache por recurso e filtro.
- Estados independentes de carregamento, erro com nova tentativa e ausência. Null/NaN do Plotly representa ausência; nunca zero. Valores negativos de crescimento são preservados.
- Exportação CSV por seção, gerada no servidor a partir das rotas confirmadas. Falha em qualquer bloco impede arquivo parcial. Sem rota de exportação inventada.

## Rotas
Catálogo central em src/features/analytics/premium-catalog.ts: 8 análises (geral, porte, origem, origem por porte, anual, MPE anual, natureza, diagnóstico) e 14 gráficos adicionais. Os cinco endpoints anteriores continuam utilizados.
Todas as URLs estão nos controllers do backend.tar enviado. Filtros são municipio_codigo, ano_inicio e ano_fim.

## Organização
- Catálogo de recursos e seções separado dos componentes.
- api/extended.ts valida permissão, recurso permitido, filtros e payload antes de entregar dados.
- extended-contracts.ts valida JSON das análises e normaliza figuras Plotly bar/scatter/pie, incluindo arrays binários. O backend Nest tipa as análises como objetos abertos; campos retornados são preservados sem atribuir métricas inventadas.
- AnalysisData, ExtendedChart e PremiumResource exibem os dados sem chamadas de API nos componentes visuais.
- api/export-section.ts e section-csv.ts isolam exportação, autenticação, metadados e escape de fórmulas.
- Contexto de filtros restrito à área do Gestor.

## Verificação da fonte
A primeira tentativa com município 013 / 2024–2025 recebeu timeout/408/502.
Nova consulta de todos os municípios / 2025 confirmou HTTP 200 em 19 dos 22 recursos do catálogo.
Respostas reais estão em docs/backend-samples (somente referências de testes, nunca fallback da interface).
Ainda responderam 502:
- graficos/valor-por-origem
- graficos/percentual-por-origem
- graficos/valor-mpe-por-natureza
Interfaces estão conectadas e permitem tentar novamente; estes três gráficos não puderam ser validados com dados reais.

Particularidades:
- graficos/percentual-empresas-por-porte retorna contagens. A interface preserva contagens e o título da fonte.
- crescimento-mpe retorna NaN binário no primeiro ano. Normalizado como null.
- Análises agregam MPE/OUTROS; gráficos básicos discriminam ME/EPP/DEMAIS.
- Gráficos por natureza usam valores das dotações e podem diferir das análises. Títulos/unidades do backend permanecem visíveis.

## Validação
- 63 testes passaram, incluindo autorização, bloqueio de rotas arbitrárias, filtros, falha sem dados fictícios, contratos de todas as respostas capturadas, arrays binários, NaN, negativos e CSV seguro.
- ESLint das áreas alteradas passou.
- Navegador: Evolução 2024–2025 exibiu 24 meses, análises anual/MPE e gráfico da participação financeira. Troca para Diagnóstico preservou filtros.
- Exportação de Diagnóstico confirmou geração de CSV na prévia de produção.
- Mobile 390px: documento sem overflow horizontal.
- Servidor de desenvolvimento reiniciado para reconhecer as novas páginas.

## Acesso
Mantido o mock autorizado: gestor@atlas.com / 123456, com assinatura simulada.
Acesso real continua condicionado a confirmação futura de assinatura no backend; não foi inventada rota de cobrança.

Build final aprovado: 34 rotas, incluindo as seis páginas do Gestor; nenhuma rota de Contratações. Navegador também confirmou as tabelas reais de Origem e Natureza na porta 3000.
