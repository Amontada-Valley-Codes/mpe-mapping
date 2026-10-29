import { Perfil, StatusUsuario } from "../enums";

export type UsuarioEntity = {
  id: string;
  nome: string;
  email: string;
  emailNormalizado: string;
  perfil: Perfil;
  status: StatusUsuario;
  primeiroAcessoPendente: boolean;
  codigoMunicipio?: string | null;
  interesse?: string | null;
  criadoEm: Date;
  atualizadoEm: Date;
  inativadoEm: Date | null;
};    