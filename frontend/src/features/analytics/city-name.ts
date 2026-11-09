import { CE_NOMES } from "./geo/ce-nomes";
import { titleCase } from "./gestor-contracts";

/**
 * Nome de município para exibir. A lista da fonte vem sem acento ("Sao Goncalo do Amarante")
 * ou toda em maiúsculas; o nome certo vem da tabela pelo código do TCE. Fora da tabela, só
 * reescreve o que está todo em maiúsculas e deixa o resto como está.
 */
export function cityName(code: string | null | undefined, name: string): string {
  const certo = code ? CE_NOMES[code] : undefined;
  if (certo) return certo;
  return name === name.toUpperCase() ? titleCase(name) : name;
}
