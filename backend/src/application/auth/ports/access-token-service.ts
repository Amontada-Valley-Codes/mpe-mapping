import type { Perfil } from "../../../domain/enums";

export type AccessTokenPayload = {
  sub: string;
  perfil: Perfil;
};

export interface AccessTokenService {
  gerar(payload: AccessTokenPayload): Promise<string>;
}