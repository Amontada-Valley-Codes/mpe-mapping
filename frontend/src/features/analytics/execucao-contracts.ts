import { z } from "zod";

// Indicadores (KPIs) e análises novas da API de dados: órgãos, fornecedores e
// prazo de pagamento. O backend devolve { data: <resposta da API de dados> }.

const numero = z.number().finite();
const talvez = numero.nullable().optional().transform((v) => v ?? null);

export const kpisSchema = z
  .object({
    data: z.object({
      cobertura_cadastral: talvez,
      alerta_cobertura: z.boolean(),
      ressalva: z.string(),
      kpis: z.array(
        z.object({
          id: z.string(),
          chave: z.string(),
          nome: z.string(),
          valor: talvez,
          unidade: z.string(),
          formula: z.string(),
          cobertura: talvez,
          detalhes: z.record(z.string(), z.unknown()).nullable().optional(),
        }),
      ),
    }),
  })
  .transform((v) => v.data);
export type KpisResposta = z.infer<typeof kpisSchema>;
export type KpiAtlas = KpisResposta["kpis"][number];

export const orgaosSchema = z
  .object({
    data: z.array(
      z.object({
        posicao: talvez,
        // Com todos os municípios, o mesmo código de órgão ("02") se repete em
        // várias cidades: a chave de cada linha é município + órgão.
        codigo_municipio: z
          .union([z.string(), z.number()])
          .nullable()
          .optional()
          .transform((v) => (v == null ? null : String(v))),
        codigo_orgao: z.union([z.string(), z.number()]).transform(String),
        orgao: z.string().nullable(),
        valor_pago: numero,
        valor_mpe: talvez,
        share_mpe: talvez,
      }),
    ),
  })
  .transform((v) => v.data);
export type OrgaoRecord = z.infer<typeof orgaosSchema>[number];

export const fornecedoresSchema = z
  .object({
    data: z.array(
      z.object({
        posicao: talvez,
        cnpj: z.string().nullable(),
        razao_social: z.string().nullable(),
        porte: z.string().nullable(),
        valor_pago: numero,
        percentual_valor: talvez,
        percentual_acumulado: talvez,
      }),
    ),
  })
  .transform((v) => v.data);
export type FornecedorRecord = z.infer<typeof fornecedoresSchema>[number];

export const prazoSchema = z
  .object({
    data: z.array(
      z.object({
        grupo: z.string(),
        qtd: talvez,
        mediana_dias: talvez,
        media_dias: talvez,
        p25_dias: talvez,
        p75_dias: talvez,
        p90_dias: talvez,
      }),
    ),
  })
  .transform((v) => v.data);
export type PrazoRecord = z.infer<typeof prazoSchema>[number];

/** Os indicadores que aparecem nos cartões, nesta ordem. */
export const KPIS_EM_DESTAQUE = [
  "share_financeiro_mpe",
  "share_fornecedores_mpe",
  "participacao_mpes_locais",
  "prazo_mediano_gap",
] as const;

/** Indicadores da página de órgãos e fornecedores. */
export const KPIS_EXECUCAO = [
  "concentracao_hhi",
  "orgaos_acima_da_meta",
  "share_mpe_ate_80_mil",
  "taxa_estorno",
] as const;

export function kpiPorChave(r: KpisResposta | undefined, chave: string) {
  return r?.kpis.find((k) => k.chave === chave) ?? null;
}

/** "36,1%", "12 dias", "2.480 pontos"... `null` vira "—", nunca zero. */
export function formatKpi(k: Pick<KpiAtlas, "valor" | "unidade">) {
  if (k.valor === null) return "—";
  const n = (casas: number) =>
    k.valor!.toLocaleString("pt-BR", {
      minimumFractionDigits: 0,
      maximumFractionDigits: casas,
    });
  switch (k.unidade) {
    case "%":
      return `${n(1)}%`;
    case "p.p.":
      return `${k.valor > 0 ? "+" : ""}${n(1)} p.p.`;
    case "dias":
      return `${n(0)} ${Math.round(k.valor) === 1 ? "dia" : "dias"}`;
    case "R$":
      return k.valor.toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
        maximumFractionDigits: 0,
      });
    default:
      return `${n(0)} ${k.unidade}`.trim();
  }
}

/** Nomes em português simples; a API chama vários de "share". */
export const KPI_NOME: Record<string, string> = {
  share_financeiro_mpe: "Dinheiro que foi para MPEs",
  share_fornecedores_mpe: "Fornecedores que são MPEs",
  participacao_mpes_locais: "Dinheiro que ficou com MPEs da cidade",
  prazo_mediano_gap: "Tempo para pagar as MPEs",
  concentracao_hhi: "Concentração dos fornecedores",
  orgaos_acima_da_meta: "Órgãos que cumprem a meta para MPEs",
  share_mpe_ate_80_mil: "MPEs nas compras até R$ 80 mil",
  taxa_estorno: "Pagamentos devolvidos",
};

/** Indicadores em %: a explicação diz o número em "de cada R$ 100", mais fácil que um percentual solto. */
const AJUDA_COM_VALOR: Record<string, (reais: string, n: string) => string> = {
  share_financeiro_mpe: (r) =>
    `De cada R$ 100 pagos, ${r} foram para micro e pequenas empresas.`,
  share_fornecedores_mpe: (_, n) =>
    `De cada 100 empresas que receberam, ${n} são micro ou pequenas.`,
  participacao_mpes_locais: (r) =>
    `De cada R$ 100 pagos, ${r} ficaram com micro e pequenas empresas da própria cidade.`,
  share_mpe_ate_80_mil: (r) =>
    `Nas compras de até R$ 80 mil (faixa reservada às MPEs pela LC 123/2006), de cada R$ 100, ${r} foram para MPEs.`,
  taxa_estorno: (r) => `De cada R$ 100 pagos, ${r} foram devolvidos depois.`,
};

export function kpiAjuda(
  chave: string,
  k: Pick<KpiAtlas, "valor" | "unidade" | "formula">,
): string {
  const comValor = AJUDA_COM_VALOR[chave];
  if (comValor && k.valor !== null && k.unidade === "%")
    return comValor(
      k.valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }),
      Math.round(k.valor).toLocaleString("pt-BR"),
    );
  return KPI_AJUDA[chave] ?? k.formula;
}

/** Explicação curta de cada indicador, em palavras simples. */
export const KPI_AJUDA: Record<string, string> = {
  share_financeiro_mpe: "Parte do valor pago que foi para microempresas e empresas de pequeno porte.",
  share_fornecedores_mpe: "Parte dos fornecedores pagos que são MPEs.",
  participacao_mpes_locais: "Parte do valor que ficou com MPEs do próprio município.",
  prazo_mediano_gap: "Metade dos pagamentos às MPEs sai em até este número de dias depois do empenho.",
  concentracao_hhi: "Mede se poucos fornecedores levam quase tudo. Acima de 2.500 pontos, o gasto está concentrado.",
  orgaos_acima_da_meta: "Parte das secretarias que pagam pelo menos 25% do valor a MPEs.",
  share_mpe_ate_80_mil: "Nos empenhos de até R$ 80 mil (faixa reservada a MPEs pela LC 123/2006), quanto foi para MPEs.",
  taxa_estorno: "Parte do valor pago que foi devolvida (estornada) depois.",
};

/** Meta da parte das MPEs por órgão (KPI-17); o serviço de dados é quem define. */
export const META_PADRAO = 25;
export function metaOrgaos(r: KpisResposta | undefined) {
  const meta = kpiPorChave(r, "orgaos_acima_da_meta")?.detalhes?.meta;
  return typeof meta === "number" && Number.isFinite(meta) ? meta : META_PADRAO;
}
