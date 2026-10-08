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
      "Acompanhe os valores ao longo do tempo e a participação das MPE.",
  },
  origin: {
    title: "Origem",
    href: "/gestor/origem",
    description:
      "Explore a origem dos fornecedores e sua relação com o porte das empresas.",
  },
  nature: {
    title: "Natureza das despesas",
    href: "/gestor/natureza",
    description:
      "Entenda a composição das despesas e a participação das MPE em cada natureza.",
  },
  territory: {
    title: "Territorial",
    href: "/gestor/territorio",
    description:
      "Compare a distribuição dos recursos entre os municípios da base.",
  },
  diagnostics: {
    title: "Diagnóstico",
    href: "/gestor/diagnostico",
    description:
      "Consulte as informações de qualidade e cobertura disponibilizadas pela fonte.",
  },
} as const;
export type AnalyticsSection = keyof typeof sections;
type Resource = {
  path: string;
  title: string;
  section: AnalyticsSection;
  kind: "analysis" | "chart";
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
  },
  origin: {
    path: "analise/origem",
    title: "Análise por origem",
    section: "origin",
    kind: "analysis",
  },
  originSize: {
    path: "analise/origem-por-porte",
    title: "Origem por porte",
    section: "origin",
    kind: "analysis",
  },
  annual: {
    path: "analise/anual",
    title: "Análise anual",
    section: "evolution",
    kind: "analysis",
  },
  mpeAnnual: {
    path: "analise/mpe-anual",
    title: "MPE por ano",
    section: "evolution",
    kind: "analysis",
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
  },
  mpeShare: {
    path: "graficos/evolucao-share-mpe",
    title: "Evolução da participação financeira MPE",
    section: "evolution",
    kind: "chart",
  },
  mpeCompanies: {
    path: "graficos/evolucao-participacao-empresas-mpe",
    title: "Evolução da participação de empresas MPE",
    section: "evolution",
    kind: "chart",
  },
  mpeGrowth: {
    path: "graficos/crescimento-mpe",
    title: "Crescimento MPE",
    section: "evolution",
    kind: "chart",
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
  },
} as const satisfies Record<string, Resource>;
export type ResourceId = keyof typeof resources;
export function sectionResources(section: AnalyticsSection) {
  return (Object.keys(resources) as ResourceId[]).filter(
    (id) => resources[id].section === section,
  );
}
