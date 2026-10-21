import type { Opportunity } from "./types";

// Registros fictícios só para desenvolvimento e para o ambiente de teste.
// A compatibilidade é dado do exemplo, nunca calculada pela interface.
// As datas são relativas a hoje, para o exemplo não ficar velho.
const examples = [
  // id, objeto, órgão, cidade, UF, categoria, valor, dias até a abertura, compatibilidade, motivo, fonte
  ["001", "Aquisição de equipamentos de informática", "Secretaria Municipal de Educação", "Belo Horizonte", "MG", "Tecnologia", 284500, 2, "Alta", "Objeto de tecnologia, mesma área do seu CNAE principal.", "PNCP"],
  ["005", "Fornecimento de produtos de limpeza", "Secretaria de Administração", "Salvador", "BA", "Suprimentos", 72400, 6, "Compatível", "Atividade secundária cadastrada em suprimentos.", "PNCP"],
  ["002", "Fornecimento de materiais de escritório", "Prefeitura Municipal de Curitiba", "Curitiba", "PR", "Suprimentos", 96700, 7, "Alta", "Atividade secundária e cota exclusiva para ME/EPP.", "PNCP"],
  ["003", "Serviços de suporte e manutenção de sistemas", "Instituto Municipal de Administração", "Recife", "PE", "Tecnologia", 420000, 8, "Compatível", "Serviço de tecnologia; valor acima da sua faixa habitual.", "PNCP"],
  ["004", "Aquisição de mobiliário para unidades de saúde", "Secretaria Municipal de Saúde", "Fortaleza", "CE", "Mobiliário", 178900, 9, "", "", "TCE-CE"],
  ["006", "Serviços de infraestrutura de rede", "Fundação Municipal de Cultura", "Aquiraz", "CE", "Tecnologia", 156000, 12, "Alta", "Objeto de tecnologia, mesma área do seu CNAE.", "TCE-CE"],
  ["007", "Aquisição de alimentos para unidades públicas", "Secretaria Municipal de Assistência", "Goiânia", "GO", "Alimentação", 312000, 16, "", "", "PNCP"],
  ["008", "Licenciamento de software de gestão", "Câmara Municipal", "Aracati", "CE", "Tecnologia", 189000, 22, "Alta", "Objeto de software, atividade principal da empresa.", "TCE-CE"],
  ["009", "Serviços de conservação predial", "Secretaria de Infraestrutura", "Porto Alegre", "RS", "Serviços", 238000, -17, "", "", "PNCP"],
] as const;

const iso = (d: Date) => d.toISOString().slice(0, 10);
const plusDays = (base: Date, n: number) => {
  const d = new Date(base);
  d.setDate(d.getDate() + n);
  return d;
};

export function buildOpportunityFixtures(today = new Date()): Opportunity[] {
  return examples.map((r, i) => {
    const opening = plusDays(today, r[7]);
    return {
      id: r[0],
      number: `PE ${r[0]}/2026`,
      title: r[1],
      agency: r[2],
      city: r[3],
      state: r[4],
      category: r[5],
      value: r[6],
      opening: iso(opening),
      published: iso(plusDays(opening, -15)),
      compatibility: r[8] || undefined,
      reason: r[9] || undefined,
      status: r[7] < 0 ? "Encerrada" : "Aberta",
      modality: "Pregão eletrônico",
      source: r[10],
      description: `Contratação para ${r[1].toLowerCase()}, com entrega parcelada conforme a necessidade do órgão. Registro fictício, preparado para o ambiente de teste do Atlas.`,
      requirements: [
        "Habilitação jurídica",
        "Regularidade fiscal e trabalhista",
        "Proposta técnica",
      ],
      items: [
        { name: r[1], quantity: (i + 1) * 10, unit: "unidades" },
        { name: "Entrega e instalação", quantity: 1, unit: "serviço" },
      ],
      documents: [{ name: "Edital e anexos (PDF)" }, { name: "Termo de referência (PDF)" }],
    };
  });
}

/** Mantido para quem ainda importa a lista pronta. */
export const opportunityFixtures = buildOpportunityFixtures();
