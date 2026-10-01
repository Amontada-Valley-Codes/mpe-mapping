import { Perfil, StatusUsuario } from "../enums";

export type UsuarioEntity = {
  id: string;
  nome: string;
  email: string;
  emailNormalizado: string;
  perfil: Perfil;
  status: StatusUsuario;
  primeiroAcessoPendente: boolean;
  criadoEm: Date;
  atualizadoEm: Date;
  inativadoEm: Date | null;
};  