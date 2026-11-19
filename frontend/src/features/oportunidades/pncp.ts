import { z } from "zod";
import type { Opportunity } from "./types";

// Siglas que continuam em maiúsculas quando o título é convertido.
const SIGLAS = new Set([
  "ME", "EPP", "MEI", "CNPJ", "CPF", "CRAS", "CREAS", "CAPS", "UBS", "UPA",
  "SUS", "SRP", "TI", "EPI", "EPIS", "GLP", "LTDA", "CE", "PNCP", "ABNT", "NBR",
]);

/**
 * Título todo em maiúsculas (comum no PNCP) vira texto normal, com a primeira
 * letra maiúscula e as siglas conhecidas preservadas. Os outros não mudam.
 */
export function semCaixaAlta(texto: string) {
  const letras = texto.replace(/[^\p{L}]/gu, "");
  if (letras.length < 8) return texto;
  const maiusculas = letras.replace(/[^\p{Lu}]/gu, "").length;
  if (maiusculas / letras.length < 0.7) return texto;
  return texto
    .toLocaleLowerCase("pt-BR")
    .replace(/\p{L}+/gu, (w) => {
      const sigla = w.toLocaleUpperCase("pt-BR");
      return SIGLAS.has(sigla) ? sigla : w;
    })
    .replace(/^\P{L}*\p{L}/u, (c) => c.toLocaleUpperCase("pt-BR"));
}

// Uma licitação de /dashboard/pncp/licitacoes no formato das telas de oportunidades.
const dataHora = z.string().regex(/^\d{4}-\d{2}-\d{2}/);
const licitacaoSchema = z.object({
  numero_controle_pncp: z.string().min(1),
  objeto: z.string().nullish(),
  informacao_complementar: z.string().nullish(),
  modalidade_nome: z.string().nullish(),
  valor_estimado: z.number().nullish(),
  valor_homologado: z.number().nullish(),
  data_publicacao: dataHora,
  data_abertura_proposta: dataHora.nullish(),
  data_encerramento_proposta: dataHora.nullish(),
  orgao_nome: z.string().nullish(),
  orgao_cnpj: z.string().nullish(),
  unidade_nome: z.string().nullish(),
  municipio_nome: z.string().nullish(),
  uf: z.string().nullish(),
  processo: z.string().nullish(),
  numero_compra: z.string().nullish(),
  ano_compra: z.number().nullish(),
  modo_disputa: z.string().nullish(),
  amparo_legal: z.string().nullish(),
  srp: z.boolean().nullish(),
  situacao_nome: z.string().nullish(),
  link_processo: z.string().nullish(),
});

/** "2026-11-16T07:30:00.000" → "16/11/2026 às 07:30". As datas do PNCP já vêm no horário de Fortaleza. */
const quando = (v: string) => {
  const dia = `${v.slice(8, 10)}/${v.slice(5, 7)}/${v.slice(0, 4)}`;
  const hora = v.slice(11, 16);
  return /^\d{2}:\d{2}$/.test(hora) ? `${dia} às ${hora}` : dia;
};

const cnpj = (v: string) =>
  /^\d{14}$/.test(v)
    ? v.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5")
    : v;

/**
 * Página da licitação no PNCP, montada do número de controle (CNPJ-1-SEQUENCIAL/ANO).
 * Toda licitação tem; o link do órgão (link_processo) falta em 3 de cada 4.
 */
export const paginaPncp = (numero: string) => {
  const m = /^(\d{14})-\d+-(\d+)\/(\d{4})$/.exec(numero);
  return m ? `https://pncp.gov.br/app/editais/${m[1]}/${m[3]}/${Number(m[2])}` : undefined;
};

const reais = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/**
 * Devolve null para o que não serve: item fora do formato ou sem prazo de
 * proposta (dispensa, inexigibilidade), em que a empresa não tem como concorrer.
 */
export function fromPncp(item: unknown): Opportunity | null {
  const parsed = licitacaoSchema.safeParse(item);
  if (!parsed.success || !parsed.data.data_encerramento_proposta) return null;
  const l = parsed.data;
  const fim = l.data_encerramento_proposta!;
  // "Dados da contratação" em grupos por assunto; o que não veio fica de fora.
  const grupos: [string, [string, string | null | undefined][]][] = [
    [
      "Prazo para propostas",
      [
        ["Abertura", l.data_abertura_proposta && quando(l.data_abertura_proposta)],
        ["Encerramento", quando(fim)],
      ],
    ],
    [
      "Quem compra",
      [
        ["Órgão", l.orgao_nome],
        ["CNPJ do órgão", l.orgao_cnpj && cnpj(l.orgao_cnpj)],
        [
          "Unidade compradora",
          l.unidade_nome && l.unidade_nome !== l.orgao_nome ? l.unidade_nome : null,
        ],
      ],
    ],
    [
      "Como é a disputa",
      [
        ["Modo de disputa", l.modo_disputa],
        // srp = sistema de registro de preços: o órgão reserva o preço e pede quando precisar.
        [
          "Tipo de compra",
          l.srp == null
            ? null
            : l.srp
              ? "Por demanda: o órgão pede aos poucos, conforme precisar, e não é obrigado a comprar tudo"
              : "Compra única, com a quantidade definida no edital",
        ],
        ["Amparo legal", l.amparo_legal],
      ],
    ],
    [
      "Identificação no PNCP",
      [
        ["Processo", l.processo],
        [
          "Número da compra",
          l.numero_compra &&
            (l.ano_compra ? `${l.numero_compra}/${l.ano_compra}` : l.numero_compra),
        ],
        ["Situação", l.situacao_nome],
        ["Valor homologado", l.valor_homologado ? reais(l.valor_homologado) : null],
      ],
    ],
  ];
  const facts = grupos
    .map(([title, rows]) => ({
      title,
      rows: rows.filter((r): r is [string, string] => !!r[1]),
    }))
    .filter((g) => g.rows.length > 0);
  return {
    id: l.numero_controle_pncp,
    number: l.numero_controle_pncp,
    title: semCaixaAlta(l.objeto?.trim() || "Objeto não informado"),
    agency: l.orgao_nome ?? "",
    city: l.municipio_nome ?? "",
    state: l.uf ?? "",
    // O PNCP não classifica por área; a tela esconde o que vier vazio.
    category: "",
    // "Encerrada" sai do prazo (deadline), que olha a data de hoje.
    status: "Aberta",
    suspended: /suspens/i.test(l.situacao_nome ?? ""),
    modality: l.modalidade_nome ?? "",
    value: l.valor_estimado ?? 0,
    awardedValue: l.valor_homologado || undefined,
    published: l.data_publicacao.slice(0, 10),
    opening: fim.slice(0, 10),
    proposalsFrom: l.data_abertura_proposta?.slice(0, 10),
    closingTime: /^\d{2}:\d{2}$/.test(fim.slice(11, 16)) ? fim.slice(11, 16) : undefined,
    description: l.informacao_complementar?.trim() ?? "",
    requirements: [],
    items: [],
    documents: [],
    facts,
    // Sem número no formato, cai no link do órgão; ele vem de fora, então só https.
    sourceUrl:
      paginaPncp(l.numero_controle_pncp) ??
      (l.link_processo?.startsWith("https://") ? l.link_processo : undefined),
    source: "PNCP",
  };
}
