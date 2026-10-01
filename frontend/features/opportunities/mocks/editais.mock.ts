import type { Edital } from "@/features/opportunities/types/edital";

export const editaisMock: Edital[] = [
  {
    id: "1",
    titulo: "Aquisição de materiais de limpeza",
    orgao: "Prefeitura de Fortaleza",
    modalidade: "Pregão Eletrônico",
    categoria: "Material de Consumo",
    municipio: "Fortaleza",
    status: "Aberto",
    valorEstimado: 250000,
    publicadoEm: "15/05/2026",
    prazoEntrega: "01/06/2026",

    descricao:
      "Contratação de empresa para fornecimento parcelado de materiais de limpeza e higiene destinados às unidades administrativas do município.",

    objeto:
      "Fornecimento de materiais de limpeza, higiene e conservação conforme demanda dos órgãos municipais.",

    requisitos: [
      "Situação cadastral regular",
      "Atividade econômica compatível com o objeto",
      "Regularidade fiscal e trabalhista",
      "Capacidade de fornecimento dos itens solicitados",
    ],

    documentos: [
      "Cartão CNPJ",
      "Contrato social ou documento equivalente",
      "Certidão de regularidade fiscal",
      "Certidão negativa de débitos trabalhistas",
    ],

    contato: "Comissão de Licitação - Prefeitura de Fortaleza",

    observacoes:
      "Oportunidade com itens compatíveis com fornecedores classificados como ME ou EPP.",

    compatibilidade: 95,

    camadaCorrespondencia: "CNAE_ITEM",
    confiancaCorrespondencia: 92,
  },

  {
    id: "2",
    titulo: "Fornecimento de gêneros alimentícios",
    orgao: "Secretaria da Educação - CE",
    modalidade: "Pregão Eletrônico",
    categoria: "Material de Consumo",
    municipio: "Sobral",
    status: "Aberto",
    valorEstimado: 180000,
    publicadoEm: "14/05/2026",
    prazoEntrega: "07/06/2026",

    descricao:
      "Aquisição de gêneros alimentícios destinados ao abastecimento de unidades educacionais.",

    objeto:
      "Fornecimento parcelado de alimentos não perecíveis e demais gêneros previstos no termo de referência.",

    requisitos: [
      "Empresa regularmente constituída",
      "Atividade compatível com fornecimento de alimentos",
      "Regularidade sanitária quando aplicável",
      "Regularidade fiscal",
    ],

    documentos: [
      "Cartão CNPJ",
      "Alvará de funcionamento",
      "Documentação sanitária aplicável",
      "Certidões fiscais",
    ],

    contato: "Setor de Compras - Secretaria da Educação",

    observacoes:
      "O edital possui itens com potencial de participação de pequenos fornecedores locais.",

    compatibilidade: 82,

    camadaCorrespondencia: "CNAE_ITEM",
    confiancaCorrespondencia: 79,
  },

  {
    id: "3",
    titulo: "Serviços de manutenção predial",
    orgao: "Prefeitura de Sobral",
    modalidade: "Concorrência",
    categoria: "Obras e Instalações",
    municipio: "Sobral",
    status: "Em andamento",
    valorEstimado: 320000,
    publicadoEm: "10/05/2026",
    prazoEntrega: "20/06/2026",

    descricao:
      "Contratação de serviços de manutenção preventiva e corretiva em prédios públicos municipais.",

    objeto:
      "Execução de pequenos reparos, manutenção elétrica, hidráulica, pintura e conservação predial.",

    requisitos: [
      "Experiência comprovada em manutenção predial",
      "Equipe técnica compatível",
      "Regularidade fiscal",
      "Atividade econômica compatível",
    ],

    documentos: [
      "Cartão CNPJ",
      "Atestados de capacidade técnica",
      "Certidões fiscais",
      "Documentação societária",
    ],

    contato: "Secretaria de Infraestrutura - Prefeitura de Sobral",

    observacoes:
      "Pode ser interessante para EPPs atuantes no setor de construção e manutenção.",

    compatibilidade: 41,

    camadaCorrespondencia: "MAPEAMENTO_DIVISAO_GRUPO",
    confiancaCorrespondencia: 38,
  },

  {
    id: "4",
    titulo: "Aquisição de equipamentos de informática",
    orgao: "Secretaria da Saúde - CE",
    modalidade: "Pregão Eletrônico",
    categoria: "Equipamentos e Material Permanente",
    municipio: "Fortaleza",
    status: "Encerrado",
    valorEstimado: 95000,
    publicadoEm: "30/04/2026",
    prazoEntrega: "15/05/2026",

    descricao:
      "Aquisição de equipamentos de informática destinados à modernização de unidades administrativas.",

    objeto:
      "Fornecimento de computadores, monitores, periféricos e acessórios de informática.",

    requisitos: [
      "Empresa do setor de tecnologia",
      "Garantia mínima dos equipamentos",
      "Regularidade fiscal",
      "Capacidade de entrega dentro do prazo",
    ],

    documentos: [
      "Cartão CNPJ",
      "Certidões fiscais",
      "Comprovação de garantia",
      "Documentação societária",
    ],

    contato: "Coordenação de Compras - Secretaria da Saúde",

    observacoes:
      "Processo encerrado, mantido na plataforma para consulta e análise histórica.",

    compatibilidade: 38,

    camadaCorrespondencia: "PALAVRA_CHAVE",
    confiancaCorrespondencia: 35,
  },

  {
    id: "5",
    titulo: "Contratação de serviços de tecnologia",
    orgao: "Prefeitura de Juazeiro do Norte",
    modalidade: "Pregão Eletrônico",
    categoria: "Serviços de TIC - Pessoa Jurídica",
    municipio: "Juazeiro do Norte",
    status: "Aberto",
    valorEstimado: 410000,
    publicadoEm: "18/05/2026",
    prazoEntrega: "10/06/2026",

    descricao:
      "Contratação de empresa especializada para prestação de serviços de tecnologia da informação.",

    objeto:
      "Prestação de serviços de suporte técnico, manutenção de sistemas e infraestrutura tecnológica.",

    requisitos: [
      "Experiência comprovada em serviços de tecnologia",
      "Equipe técnica qualificada",
      "Regularidade fiscal",
      "Atividade econômica compatível",
    ],

    documentos: [
      "Cartão CNPJ",
      "Atestados de capacidade técnica",
      "Certidões fiscais",
      "Comprovação de qualificação técnica",
    ],

    contato: "Departamento de Tecnologia - Prefeitura de Juazeiro do Norte",

    observacoes:
      "Oportunidade relevante para empresas de tecnologia classificadas como ME ou EPP.",

    compatibilidade: 32,

    camadaCorrespondencia: "PALAVRA_CHAVE",
    confiancaCorrespondencia: 29,
  },

  {
    id: "6",
    titulo: "Consultoria para modernização administrativa",
    orgao: "Prefeitura de Caucaia",
    modalidade: "Concorrência",
    categoria: "Serviços de Consultoria",
    municipio: "Caucaia",
    status: "Em andamento",
    valorEstimado: 210000,
    publicadoEm: "08/05/2026",
    prazoEntrega: "25/06/2026",

    descricao:
      "Contratação de consultoria especializada para modernização de processos administrativos.",

    objeto:
      "Diagnóstico, revisão e melhoria de processos internos da administração municipal.",

    requisitos: [
      "Experiência em consultoria empresarial ou pública",
      "Equipe técnica qualificada",
      "Regularidade fiscal",
      "Comprovação de capacidade técnica",
    ],

    documentos: [
      "Cartão CNPJ",
      "Atestados de capacidade técnica",
      "Currículos da equipe",
      "Certidões fiscais",
    ],

    contato: "Secretaria de Gestão - Prefeitura de Caucaia",

    observacoes:
      "Edital com potencial para empresas de consultoria e serviços especializados.",

    compatibilidade: 35,

    camadaCorrespondencia: "PALAVRA_CHAVE",
    confiancaCorrespondencia: 32,
  },

  {
    id: "7",
    titulo: "Serviços de desenvolvimento de sistema web",
    orgao: "Prefeitura de Maracanaú",
    modalidade: "Pregão Eletrônico",
    categoria: "Serviços de TIC - Pessoa Jurídica",
    municipio: "Maracanaú",
    status: "Aberto",
    valorEstimado: 165000,
    publicadoEm: "19/05/2026",
    prazoEntrega: "12/06/2026",

    descricao:
      "Contratação de empresa especializada para desenvolvimento e implantação de sistema web.",

    objeto:
      "Desenvolvimento de plataforma digital para gestão de serviços municipais.",

    requisitos: [
      "Experiência em desenvolvimento web",
      "Equipe com profissionais de tecnologia",
      "Regularidade fiscal",
      "Capacidade de suporte e manutenção",
    ],

    documentos: [
      "Cartão CNPJ",
      "Portfólio ou atestados técnicos",
      "Certidões fiscais",
      "Documentação societária",
    ],

    contato: "Coordenação de Tecnologia - Prefeitura de Maracanaú",

    observacoes:
      "Oportunidade direcionada a empresas de desenvolvimento de software e tecnologia.",

    compatibilidade: 29,

    camadaCorrespondencia: "PALAVRA_CHAVE",
    confiancaCorrespondencia: 26,
  },

  {
    id: "8",
    titulo: "Aquisição de mobiliário para unidades administrativas",
    orgao: "Prefeitura do Crato",
    modalidade: "Pregão Eletrônico",
    categoria: "Equipamentos e Material Permanente",
    municipio: "Crato",
    status: "Aberto",
    valorEstimado: 138000,
    publicadoEm: "17/05/2026",
    prazoEntrega: "08/06/2026",

    descricao:
      "Aquisição de mobiliário destinado à estruturação de unidades administrativas municipais.",

    objeto:
      "Fornecimento de mesas, cadeiras, armários e demais itens de mobiliário corporativo.",

    requisitos: [
      "Empresa do ramo de comércio ou fabricação de móveis",
      "Produtos com especificações compatíveis",
      "Regularidade fiscal",
      "Capacidade de entrega",
    ],

    documentos: [
      "Cartão CNPJ",
      "Catálogo dos produtos",
      "Certidões fiscais",
      "Documentação societária",
    ],

    contato: "Setor de Compras - Prefeitura do Crato",

    observacoes:
      "Pode ser compatível com fornecedores locais classificados como ME ou EPP.",

    compatibilidade: 67,

    camadaCorrespondencia: "MAPEAMENTO_DIVISAO_GRUPO",
    confiancaCorrespondencia: 64,
  },
];
