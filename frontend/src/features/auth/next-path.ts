/**
 * Para onde voltar depois do login (ex.: /poder-publico). Só caminhos internos
 * do Atlas: "//outro-site" ou "https://..." são ignorados, para o link de login
 * não servir para mandar a pessoa a outro site.
 */
export function safeNext(value: unknown): string | null {
  if (typeof value !== "string") return null;
  return /^\/(?![/\\])[\w\-./?=&%]*$/.test(value) ? value : null;
}
