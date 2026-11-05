import { Feedback } from "./Feedback";

/**
 * Erro dentro das áreas logadas (gestor, empresa, admin): a barra lateral continua na tela
 * e só o conteúdo é trocado. `retry` busca os dados de novo (Next 16.3+).
 */
export function SectionError({ retry }: { retry: () => void }) {
  return (
    <Feedback
      error
      title="Não foi possível abrir esta página."
      description="Tente de novo em alguns segundos. Se continuar, a fonte de dados pode estar iniciando ou fora do ar por um momento."
      retry={retry}
    />
  );
}
