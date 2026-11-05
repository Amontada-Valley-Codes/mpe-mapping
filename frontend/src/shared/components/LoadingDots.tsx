/**
 * Três pontinhos que acendem um depois do outro, no lugar de um número que
 * ainda está chegando. Herdam a cor e o tamanho do texto em volta.
 */
export function LoadingDots({ label = "Carregando" }: { label?: string }) {
  return (
    <span role="status" aria-label={label} className="loading-dots">
      <span aria-hidden />
      <span aria-hidden />
      <span aria-hidden />
    </span>
  );
}
