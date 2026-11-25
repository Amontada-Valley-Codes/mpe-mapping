/**
 * Link de troca de senha sem tabela: a assinatura cobre a senha atual, então o
 * link morre sozinho quando a senha muda (uso único) ou quando expira.
 */
export interface AssinadorDeRedefinicaoSenha {
  gerar(usuarioId: string, senhaHash: string, expiraEm: Date): string;

  /** Usuário escrito no token, ainda sem conferir nada; quem decide é `confere`. */
  usuarioDo(token: string): string | null;

  confere(token: string, senhaHash: string, agora: Date): boolean;
}
