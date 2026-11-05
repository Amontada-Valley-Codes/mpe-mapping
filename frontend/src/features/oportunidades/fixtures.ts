import type { Opportunity } from "./types";

// Registros fictícios só para desenvolvimento e para o ambiente de teste.
// A compatibilidade é dado do exemplo, nunca calculada pela interface. Ela tem de bater
// com a empresa de exemplo (empresa/store.ts), que é de tecnologia: CNAEs 6201-5/01
// (software), 6209-1/00 (suporte em TI) e 4751-2/01 (comércio de informática). Limpeza,
// escritório, móveis, alimentos e obras não combinam com ela.
// As datas são relativas a hoje, para o exemplo não ficar velho.
const examples = [
  // id, objeto, órgão, cidade, UF, categoria, valor, dias até a abertura, compatibilidade, motivo, fonte
  ["001", "Aquisição de equipamentos de informática", "Secretaria Municipal de Educação", "Sobral", "CE", "Tecnologia", 284500, 2, "Alta", "Equipamentos de informática: está no seu CNAE de comércio de informática.", "PNCP"],
  ["005", "Fornecimento de produtos de limpeza", "Secretaria de Administração", "Juazeiro do Norte", "CE", "Limpeza", 72400, 6, "", "", "PNCP"],
  ["002", "Fornecimento de materiais de escritório", "Prefeitura Municipal do Crato", "Crato", "CE", "Escritório", 96700, 7, "", "", "PNCP"],
  ["003", "Serviços de suporte e manutenção de sistemas", "Instituto Municipal de Administração", "Caucaia", "CE", "Tecnologia", 420000, 8, "Compatível", "Suporte em TI está nos seus CNAEs, mas o valor passa da faixa habitual da empresa.", "PNCP"],
  ["004", "Aquisição de mobiliário para unidades de saúde", "Secretaria Municipal de Saúde", "Fortaleza", "CE", "Mobiliário", 178900, 9, "", "", "TCE-CE"],
  ["006", "Serviços de infraestrutura de rede", "Fundação Municipal de Cultura", "Aquiraz", "CE", "Tecnologia", 156000, 12, "Compatível", "Serviço de tecnologia ligado ao seu CNAE de suporte em TI.", "TCE-CE"],
  ["007", "Aquisição de alimentos para unidades públicas", "Secretaria Municipal de Assistência", "Iguatu", "CE", "Alimentação", 312000, 16, "", "", "PNCP"],
  ["008", "Licenciamento de software de gestão", "Câmara Municipal", "Aracati", "CE", "Tecnologia", 189000, 22, "Alta", "Software de gestão: é a atividade principal da empresa (desenvolvimento de programas).", "TCE-CE"],
  ["009", "Serviços de conservação predial", "Secretaria de Infraestrutura", "Maracanaú", "CE", "Serviços", 238000, -17, "", "", "PNCP"],
] as const;

// Itens do edital de cada exemplo, para a busca por palavra-chave nos itens.
const ITEMS: Record<string, [string, number, string][]> = {
  "001": [["Notebook i5, 8 GB de memória, SSD 256 GB", 40, "unidades"], ["Monitor LED 24 polegadas", 40, "unidades"], ["Nobreak 1200 VA", 20, "unidades"]],
  "005": [["Água sanitária 1 litro", 600, "frascos"], ["Detergente neutro 500 ml", 900, "frascos"], ["Papel higiênico folha dupla", 300, "fardos"]],
  "002": [["Papel A4 75 g/m²", 1200, "resmas"], ["Caneta esferográfica azul", 2000, "unidades"], ["Grampeador de mesa", 80, "unidades"]],
  "003": [["Suporte técnico mensal ao sistema de protocolo", 12, "meses"], ["Manutenção corretiva de servidores", 12, "meses"]],
  "004": [["Cadeira de escritório giratória", 120, "unidades"], ["Mesa para consultório", 45, "unidades"], ["Armário de aço com 2 portas", 30, "unidades"]],
  "006": [["Cabeamento estruturado categoria 6", 4000, "metros"], ["Switch gerenciável 24 portas", 6, "unidades"], ["Ponto de acesso Wi-Fi", 18, "unidades"]],
  "007": [["Arroz tipo 1, pacote de 5 kg", 800, "pacotes"], ["Feijão carioca, pacote de 1 kg", 1500, "pacotes"], ["Óleo de soja 900 ml", 700, "unidades"]],
  "008": [["Licença de software de gestão de pessoal", 1, "licença"], ["Implantação e treinamento", 1, "serviço"]],
  "009": [["Pintura de paredes internas", 2500, "m²"], ["Troca de telhas", 600, "m²"]],
};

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
      items: (ITEMS[r[0]] ?? [[r[1], (i + 1) * 10, "unidades"]]).map(
        ([name, quantity, unit]) => ({ name, quantity, unit }),
      ),
      documents: [{ name: "Edital e anexos (PDF)" }, { name: "Termo de referência (PDF)" }],
    };
  });
}

/** Mantido para quem ainda importa a lista pronta. */
export const opportunityFixtures = buildOpportunityFixtures();
