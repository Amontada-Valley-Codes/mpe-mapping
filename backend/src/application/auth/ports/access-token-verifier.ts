import type { EscopoSessao, Perfil } from '../../../domain/enums';

export type VerifiedAccessTokenPayload = {
  sub: string;
  perfil: Perfil;
  sid: string;
  /** Presente somente em tokens emitidos com escopo explícito. */
  escopo?: EscopoSessao;
};

export interface AccessTokenVerifier {
  verificar(token: string): Promise<VerifiedAccessTokenPayload>;
}
