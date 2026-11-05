/**
 * Campos, rótulo e botão das telas de entrada (login, conta grátis, cadastro da empresa):
 * o visual do login é o de referência. A cor da borda fica de fora para o login poder
 * trocá-la quando há erro; os outros usam `authFieldBorder`.
 */
export const authField =
  "min-h-[54px] w-full rounded-xl border-[1.5px] bg-white px-4 text-[17px] text-ink outline-none focus:border-ink focus:ring-2 focus:ring-[#91b9e7]";

export const authFieldBorder = "border-line-mid aria-invalid:border-danger";

export const authLabel = "text-[15px] font-semibold";

export const authButton =
  "inline-flex min-h-14 items-center justify-between rounded-xl bg-ink px-5 text-[17px] font-extrabold text-white hover:bg-primary-hover disabled:opacity-70";
