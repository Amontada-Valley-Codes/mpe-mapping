# Integração do Atlas — 07/10/2026

O frontend existente foi preservado. A configuração local agora aponta para https://atlas-mpe-deploy.onrender.com/api/v1, com autenticação e cadastro temporários habilitados por solicitação do usuário. O arquivo backend.tar foi lido sem executar código, extrair credenciais ou substituir o projeto.

## Rotas confirmadas e utilizadas

Fonte: [Swagger publicado](https://atlas-mpe-deploy.onrender.com/docs), controladores e serviços do backend enviado. O snapshot público do Swagger está em backend-swagger-init.js.txt.

| Recurso                  | Rota relativa a /api/v1          | Situação                                                           |
| ------------------------ | -------------------------------- | ------------------------------------------------------------------ |
| Municípios               | GET /dashboard/municipios        | Integrado; códigos preservados como strings                        |
| Distribuição mensal      | GET /dashboard/analise/mensal    | Integrado                                                          |
| Participação empresarial | GET /dashboard/analise/porte     | Integrado; classificação original da fonte                         |
| Distribuição territorial | GET /dashboard/analise/municipio | Integrado                                                          |
| Login                    | POST /auth/login                 | Adaptador de cookies implementado; confirmação depende de /auth/me |
| Sessão atual             | GET /auth/me                     | Contrato validado; deploy retornou objeto vazio                    |
| CSRF                     | GET /auth/csrf                   | Usado antes de renovação e logout                                  |
| Renovação                | POST /auth/refresh               | Implementado e testado com transporte simulado                     |
| Logout                   | POST /auth/logout                | Revoga sessão remota antes de limpar cookies locais                |

O filtro de ano continua único: ano_inicio e ano_fim recebem o mesmo valor. Município usa municipio_codigo, não o código IBGE. Filtros de UF e porte não são enviados, pois não existem no DTO publicado. Cache de consultas no React Query evita recargas desnecessárias; falhas são exibidas por seção, sem substituir dados ausentes por valores fictícios.

## Formato dos dados e limites de interpretação

As respostas analíticas retornam { data: ... }. Municípios estão em data.elements. As análises mensal, por porte e por município retornam listas. Os schemas em features/analytics/contracts.ts validam os campos observados no serviço real. Respostas incompatíveis geram aviso e não entram nos gráficos.

A fonte atualmente retorna MPE, OUTROS e NÃO INFORMADO; não existe separação confiável entre ME e EPP nesse endpoint. O frontend preserva esses grupos. Os totais monetários são somados a partir da distribuição mensal. Não se somam quantidades de licitações entre portes/meses como se fossem processos únicos. Meses ausentes não são convertidos em zero. A cobertura exibida corresponde exclusivamente às localidades retornadas; não se afirma cobertura nacional completa.

## Autenticação e pendência concreta no backend

O backend recebe email e senha no corpo JSON, apesar de o Swagger usar ApiQuery. O login responde { data: { id, perfil, status } } e envia access_token e refresh_token por Set-Cookie; não retorna token no JSON e não aceita Bearer no AuthGuard.

As Server Actions atuam como intermediário no mesmo domínio do frontend: apenas os dois cookies de sessão são persistidos como HttpOnly; as chamadas servidor-servidor encaminham Cookie. Tokens não são expostos em componentes, localStorage ou respostas públicas. CSRF usa o token retornado por /auth/csrf junto ao respectivo cookie _csrf. Chamadas não seguem redirecionamentos para evitar encaminhamento de credenciais a outro destino.

Bloqueio observado: GET /auth/me retorna HTTP 200 com {}. No arquivo recebido, o método me lê request.user sem AuthGuard e não há APP_GUARD no AppModule. Assim, o frontend não confirma uma identidade válida e não libera uma área protegida com base somente no login ou em um JWT decodificado. O backend precisa proteger /auth/me e retornar data.id e data.perfil (ADMIN, GESTOR ou MPE). Após isso, o fluxo implementado pode ser validado com uma conta real. Nenhuma credencial real foi utilizada nos testes desta revisão.

## Recursos ainda não publicados

Cadastro, consulta de oportunidades, acompanhamento, documentos, perfil empresarial, preferências, cobrança, auditoria e gestão de usuários não possuem endpoints publicados correspondentes. As chamadas anteriormente propostas foram removidas. As telas permanecem preparadas e apresentam estado “Em preparação” no modo real, sem coletar dados para um serviço inexistente.

O AdminController existe no arquivo, com listagem/liberação/suspensão de empresas e limite diário, porém não está registrado no AppModule/AuthModule nem no Swagger publicado. Não foi tratado como rota disponível. Revisão documental também não deve ser confundida com liberação de acesso de empresa.

## Organização

- shared/lib/http.ts: transporte, timeouts e leitura dos erros do backend.
- features/auth/api: contratos de sessão e ponte de cookies/CSRF.
- features/auth/server: ações e autorização dos três perfis.
- features/analytics/api/live.ts: chamadas às rotas analíticas confirmadas.
- features/analytics/contracts.ts: validação de payloads e filtros.
- features/analytics/hooks: cache e ciclo de consultas.
- features/analytics/components: apresentação sem chamadas HTTP diretas.
- shared/components/UnavailableFeature.tsx: estado reutilizável para recursos futuros.

## Landing e demonstração

O botão “Começar agora” foi removido da navbar. A composição, tipografia responsiva e espaçamentos foram refinados, preservando marca, cores, fotos e seções. O painel de destaque passou a explicar as análises disponíveis, sem exibir valores fictícios de oportunidades. Os fluxos demonstrativos anteriores permanecem isolados e podem ser usados em desenvolvimento e produção com as duas flags de mock habilitadas. Não são fallback para falhas da API real.

## Verificação

- 39 testes aprovados: validadores existentes, filtros, contratos reais, cookies, CSRF, sessão incompleta/divergente, renovação, logout e falhas analíticas.
- Consultas públicas reais confirmaram municípios, dados mensais, participação e distribuição territorial. Houve timeouts HTTP 408 transitórios durante o aquecimento do serviço.
- Build de produção e TypeScript aprovados. ESLint sem erros; o aviso de parâmetro não utilizado foi corrigido e a área alterada foi verificada novamente.
- Navegador: navbar e landing conferidas em desktop e largura móvel de 390 px. Recuperação após timeout confirmada; filtro AQUIRAZ/2025 mostrou R$ 307.481.122,91, 997 itens e 106 licitações no ranking municipal.
- Capturas: screenshots/atlas-landing-integrada.jpg e screenshots/atlas-analises-reais.jpg. Prévia disponível na porta 3000.

Nenhuma publicação nem alteração do backend foi realizada.


## Acessos temporários e cadastro por perfil

Ativado em desenvolvimento e produção em 07/10/2026. Variáveis NEXT_PUBLIC_USE_MOCK_AUTH=true e NEXT_PUBLIC_USE_MOCK_REGISTRATION=true. Configure ambas no ambiente de build e execução do deploy. Para remover o modo temporário, defina ambas como false e reconstrua o frontend; as análises públicas continuam usando a API real independentemente do mock de autenticação.

Contas: admin@atlas.com, gestor@atlas.com e empresa@atlas.com; senha 123456. Destinos: /admin/dashboard, /gestor/dashboard e /empresa/dashboard. A lista de contas fica em features/auth/api/auth.mock.ts. Persistência de sessão e atalho de perfil ficam em features/auth/server/mock-session.ts; cookie HttpOnly/SameSite=Lax, Secure em produção, validade de oito horas. A camada temporária não envia suas credenciais ao backend e não cria identidades reais. São contas compartilhadas de teste.

A tela /cadastro inicia em Gestor Público. ?perfil=empresa seleciona Empresa. O painel institucional desliza entre as metades; os formulários permanecem montados para preservar os dados ao alternar. A região inativa usa inert e aria-hidden para não capturar foco. Em mobile, apresentação e formulário ficam empilhados; prefers-reduced-motion remove as transições.

Cadastro de gestor valida campos institucionais e usa a conta temporária fixa, sem armazenar o formulário. Empresa mantém as etapas já existentes e a simulação documental. Sem as flags, a interface permanece preparada e seus formulários desabilitados. Não foi criado endpoint de cadastro.

Planos: Gestor Público R$ 50/mês e Empresa R$ 30/mês, em cards separados. Valores centralizados em shared/config/product.ts; PLAN permanece compatível com as telas empresariais existentes. A fase de validação não realiza cobranças.

Validação desta etapa: 39 testes, ESLint e build de produção aprovados. No navegador, login com e-mail e senha dos três perfis confirmado no build de produção local; acesso de Empresa à rota Admin bloqueado em /403; logout confirmado sem aviso indevido; cadastro de gestor concluído com sessão temporária; etapas empresariais e troca de perfil preservadas; layout móvel de 390 px sem transbordamento horizontal. Capturas em screenshots/atlas-cadastro-gestor.jpg, atlas-cadastro-mobile.jpg e atlas-planos.jpg. Publicação remota não executada.

Atualização posterior: o módulo público voltou à composição de filtros, três cards e dois gráficos do projeto original, com município e ano único. A separação de assinatura e a primeira área aprofundada do Gestor estão documentadas em ATLAS_PODER_PUBLICO.md. As rotas de gráficos expõem ME/EPP separadamente; isso não altera o contrato agrupado de /analise/porte descrito acima.
