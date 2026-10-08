# Apresentação fiel dos dados

- O frontend seleciona rótulos exatos e formata valores; não soma ME e EPP, não deriva totais, médias ou percentuais.
- Poder Público: cards focados em ME, mais valor_total pronto de analise/anual para o município e ano. Gráficos e exportação exibem todos os portes separadamente. Ausência de uma métrica omite o card; nunca vira zero ou percentual calculado.
- Gestor: seletor de porte para os indicadores e gráficos principais; análises complementares identificadas separadamente preservam a resposta original, inclusive MPE quando explicitamente fornecido pelo backend.
- Comparações mantêm os valores de cada porte e município sem agregação. Nenhum mês é criado se não vier nas respostas.
- As amostras em backend-samples/graficos-percentual-valor-por-porte.json e graficos-percentual-empresas-por-porte.json contêm valores monetários/quantidades. O nome da rota não autoriza tratá-los como percentuais. O indicador percentual não é exibido até existir um campo explícito.
- A análise por porte da amostra retorna OUTROS, MPE e NÃO INFORMADO: não pode ser usada para deduzir ME ou EPP.
- O layout de cadastro reutiliza signup-shell, signup-intro e signup-form-panel e a transição anterior. Login mantém auth-layout. Recuperação e redefinição de senha não possuem páginas ou integração no projeto atual; nenhum fluxo fictício foi adicionado.
