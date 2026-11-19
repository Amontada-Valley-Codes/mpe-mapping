export const PLAN = {
  name: "Atlas Essencial",
  monthlyPrice: 29.9,
  benefits: [
    "Licitações do Ceará no PNCP, reunidas em um só lugar",
    "Filtros por modalidade, cidade e valor",
    "Acompanhamento dos prazos, com linha do tempo",
    "Resumo das licitações novas por e-mail",
    "Panorama das licitações do estado",
  ],
};
export const currency = (value: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    value,
  );
export const dateLabel = (value: string) =>
  new Date(value + "T12:00:00").toLocaleDateString("pt-BR");

export const PLANS = [
  {
    role: "gestor",
    label: "Gestor Público",
    monthlyPrice: 49.9,
    description:
      "Uma visão do território para orientar decisões e ampliar a participação empresarial.",
    benefits: [
      "Indicadores de contratações públicas",
      "Participação de ME e de EPP, sempre separadas",
      "Comparação entre municípios",
      "Evolução mensal e anual das compras",
      "Filtros por município e período",
    ],
  },
  {
    role: "empresa",
    label: "Empresa",
    monthlyPrice: PLAN.monthlyPrice,
    description:
      "Mais organização para encontrar oportunidades e acompanhar os próximos passos do seu negócio.",
    benefits: PLAN.benefits,
  },
] as const;
