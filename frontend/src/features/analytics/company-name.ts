import { titleCase } from "./gestor-contracts";

// Siglas de tipo de empresa que não devem virar "Sa" ou "Epp" ao capitalizar.
const SIGLAS: Record<string, string> = {
  sa: "S/A",
  epp: "EPP",
  me: "ME",
  mei: "MEI",
  eireli: "EIRELI",
  ltda: "LTDA",
  slu: "SLU",
};

/** "FARMACIA BOA VIDA EPP" → "Farmacia Boa Vida EPP". */
export function companyName(value: string | null | undefined) {
  if (!value?.trim()) return "Fornecedor não informado";
  return titleCase(value)
    .split(" ")
    .map((word) => SIGLAS[word.toLowerCase().replace(/[.,]/g, "")] ?? word)
    .join(" ");
}
