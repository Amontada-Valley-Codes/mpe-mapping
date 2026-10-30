export const sections = {
  overview: {
    title: "Visão geral",
    href: "/gestor/dashboard",
    description:
      "Indicadores principais e participação das empresas nas compras públicas.",
  },
  evolution: {
    title: "Evolução",
    href: "/gestor/evolucao",
    description:
      "Acompanhe mês a mês quanto foi pago e quanto ficou com ME, EPP e demais empresas.",
  },
  origin: {
    title: "Origem dos fornecedores",
    href: "/gestor/origem",
    description:
      "Veja se o dinheiro fica com fornecedores do próprio município, de outras cidades do Ceará ou de fora do estado.",
  },
  nature: {
    title: "Natureza das despesas",
    href: "/gestor/natureza",
    description:
      "Entenda em que o município gasta: obras, serviços, materiais e outras naturezas de despesa.",
  },
  territory: {
    title: "Distribuição territorial",
    href: "/gestor/territorio",
    description:
      "Compare a distribuição dos recursos entre os municípios da base.",
  },
  execution: {
    title: "Órgãos e fornecedores",
    href: "/gestor/orgaos",
    description:
      "Quanto cada secretaria paga às MPEs, quem são os maiores fornecedores e quanto tempo leva para pagar.",
  },
  diagnostics: {
    title: "Qualidade dos dados",
    href: "/gestor/diagnostico",
    description:
      "Saiba quanto dos registros tem porte e origem identificados e quais períodos estão cobertos.",
  },
} as const;
export type AnalyticsSection = keyof typeof sections;
type Resource = {
  path: string;
  title: string;
  section: AnalyticsSection;
  kind: "analysis" | "chart";
  /** Fora das telas: soma ME + EPP em "MPE". No Atlas, ME e EPP aparecem sempre separados. */
  hidden?: true;
};
export const resources = {
  general: {
    path: "analise",
    title: "Análise geral",
    section: "overview",
    kind: "analysis",
  },
  size: {
    path: "analise/porte",
    title: "Análise por porte",
    section: "overview",
    kind: "analysis",
    hidden: true,
  },
  origin: {
    path: "analise/origem-municipio",
    title: "Análise por origem",
    section: "origin",
    kind: "analysis",
  },
  originSize: {
    path: "analise/origem-por-porte",
    title: "Origem por porte",
    section: "origin",
    kind: "analysis",
    hidden: true,
  },
  annual: {
    path: "analise/anual",
    title: "Análise anual",
    section: "evolution",
    kind: "analysis",
  },
  mpeAnnual: {
    path: "analise/anual",
    title: "MPE por ano",
    section: "evolution",
    kind: "analysis",
    hidden: true,
  },
  nature: {
    path: "analise/natureza",
    title: "Análise por natureza",
    section: "nature",
    kind: "analysis",
  },
  diagnostics: {
    path: "analise/diagnostico",
    title: "Qualidade e cobertura dos dados",
    section: "diagnostics",
    kind: "analysis",
  },
  valueShare: {
    path: "graficos/percentual-valor-por-porte",
    title: "Participação no valor por porte",
    section: "overview",
    kind: "chart",
  },
  mpeOthers: {
    path: "graficos/mpe-vs-demais",
    title: "MPE e demais empresas",
    section: "overview",
    kind: "chart",
    hidden: true,
  },
  companyShare: {
    path: "graficos/percentual-empresas-por-porte",
    title: "Empresas por porte — detalhamento",
    section: "overview",
    kind: "chart",
  },
  meEpp: {
    path: "graficos/me-vs-epp",
    title: "ME e EPP",
    section: "overview",
    kind: "chart",
  },
  average: {
    path: "graficos/valor-medio-por-empresa",
    title: "Valor médio por empresa",
    section: "overview",
    kind: "chart",
  },
  mpeValue: {
    path: "graficos/valor-mpe-por-ano",
    title: "Valor MPE por ano",
    section: "evolution",
    kind: "chart",
    hidden: true,
  },
  mpeShare: {
    path: "graficos/evolucao-share-mpe",
    title: "Evolução da participação financeira MPE",
    section: "evolution",
    kind: "chart",
    hidden: true,
  },
  mpeCompanies: {
    path: "graficos/evolucao-participacao-empresas-mpe",
    title: "Evolução da participação de empresas MPE",
    section: "evolution",
    kind: "chart",
    hidden: true,
  },
  mpeGrowth: {
    path: "graficos/crescimento-mpe",
    title: "Crescimento MPE",
    section: "evolution",
    kind: "chart",
    hidden: true,
  },
  originValue: {
    path: "graficos/valor-por-origem",
    title: "Valor por origem",
    section: "origin",
    kind: "chart",
  },
  originShare: {
    path: "graficos/percentual-por-origem",
    title: "Participação por origem",
    section: "origin",
    kind: "chart",
  },
  natureValue: {
    path: "graficos/valor-por-natureza",
    title: "Valor por natureza",
    section: "nature",
    kind: "chart",
  },
  natureShare: {
    path: "graficos/percentual-por-natureza",
    title: "Participação por natureza",
    section: "nature",
    kind: "chart",
  },
  natureMpe: {
    path: "graficos/valor-mpe-por-natureza",
    title: "Valor MPE por natureza",
    section: "nature",
    kind: "chart",
    hidden: true,
  },
} as const satisfies Record<string, Resource>;
export type ResourceId = keyof typeof resources;
export function sectionResources(section: AnalyticsSection) {
  return (Object.keys(resources) as ResourceId[]).filter(
    (id) =>
      resources[id].section === section &&
      !("hidden" in resources[id] && resources[id].hidden),
  );
}
