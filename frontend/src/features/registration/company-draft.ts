// Temporary local draft adapter. Replace with backend persistence when supported.
// Only explicit non-secret fields are persisted; never passwords, files or approval/payment states.
const key = "atlas-company-draft-v1";
const allowed = [
  "responsavelNome",
  "email",
  "cnpj",
  "name",
  "tradeName",
  "phone",
  "area",
  "activities",
  "cnae",
  "city",
  "state",
  "size",
] as const;
export function safeCompanyDraft(values: Record<string, unknown>) {
  const result: Record<string, string> = {};
  for (const field of allowed)
    if (typeof values[field] === "string")
      result[field] = values[field] as string;
  return result;
}
export const companyDraft = {
  load() {
    try {
      const raw = localStorage.getItem(key);
      return raw ? safeCompanyDraft(JSON.parse(raw)) : null;
    } catch {
      return null;
    }
  },
  save(values: Record<string, unknown>) {
    try {
      localStorage.setItem(key, JSON.stringify(safeCompanyDraft(values)));
    } catch {
      /* Drafts are optional when browser storage is unavailable. */
    }
  },
  clear() {
    try {
      localStorage.removeItem(key);
    } catch {
      /* Storage may be disabled. */
    }
  },
};
