export type AuthenticatedUser = {
  id: string;
  perfil: string;
  /** Presente apenas em sessões limitadas (CADASTRO). */
  escopo?: string;
};
