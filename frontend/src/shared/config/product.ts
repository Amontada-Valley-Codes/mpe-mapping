export const PLAN = {
  name: "Atlas Essencial",
  monthlyPrice: 29.99,
  benefits: [
    "Oportunidades reunidas em um só lugar",
    "Compatibilidade com o perfil da empresa",
    "Acompanhamento de processos",
    "Filtros por categoria e localidade",
    "Gestão de perfil e documentos",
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
    monthlyPrice: 49.99,
    description:
      "Uma visão do território para orientar decisões e ampliar a participação empresarial.",
    benefits: [
      "Indicadores de contratações públicas",
      "Análise da participação das MPEs",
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
