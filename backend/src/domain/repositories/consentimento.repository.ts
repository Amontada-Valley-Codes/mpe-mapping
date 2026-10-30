import { TipoConsentimento } from "../enums/tipo-consentimento.enum";
import type { ConsentimentoEntity } from "../entities/consentimento.entity";

export type RegistrarConsentimentoInput = {
  usuarioId: string;
  tipo: TipoConsentimento;
  versaoTermo: string;
};

export interface ConsentimentoRepository {
  registrar(
    input: RegistrarConsentimentoInput,
  ): Promise<ConsentimentoEntity>;

  listarAtivosPorUsuario(
    usuarioId: string,
  ): Promise<ConsentimentoEntity[]>;

  revogarTodosDoUsuario(usuarioId: string, em: Date): Promise<number>;
}