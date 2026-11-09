import type { EscopoSessao, Perfil } from '../../../domain/enums';

export type AccessTokenPayload = {
  sub: string;
  perfil: Perfil;
  sid: string;
  /** Quando omitido, a sessão é tratada como COMPLETO. */
  escopo?: EscopoSessao;
};

export interface AccessTokenService {
  gerar(payload: AccessTokenPayload): Promise<string>;
}
