export type TokenConfirmacaoEmailEntity = {
  id: string;
  usuarioId: string;
  tokenHash: string;
  expiraEm: Date;
  usadoEm: Date | null;
  criadoEm: Date;
};
