/** "cadastrado" é a conta grátis (perfil CADASTRADO no backend). */
export type Role = "gestor" | "empresa" | "admin" | "cadastrado";

export interface SessionUser {
  id: string;
  nome: string;
  email: string;
  role: Role;
  /**
   * Município do cadastro. Na conta grátis, o /poder-publico fica preso a ele;
   * o Gestor Público vê todos os municípios.
   */
  municipioCodigo?: string;
  /** Nome do município do cadastro, quando o backend mandar (ou no modo de exemplo). */
  municipioNome?: string;
}
