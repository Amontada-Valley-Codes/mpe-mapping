import type { Perfil } from '../../../domain/enums';

export type VerifiedAccessTokenPayload = {
  sub: string;
  perfil: Perfil;
};

export interface AccessTokenVerifier {
  verificar(token: string): Promise<VerifiedAccessTokenPayload>;
}