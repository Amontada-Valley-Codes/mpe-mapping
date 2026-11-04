export type SessaoEntity = {
  id: string;
  usuarioId: string;
  refreshTokenHash: string;
  expiraEm: Date;
  revogadaEm: Date | null;
  criadoEm: Date;
};
