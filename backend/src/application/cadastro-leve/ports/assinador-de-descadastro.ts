export interface AssinadorDeDescadastro {
  gerar(usuarioId: string): string;
  validar(token: string): string | null;
}
