import { TipoConsentimento } from '../enums/tipo-consentimento.enum';

export type ConsentimentoEntity = {
  id: string;
  usuarioId: string;
  tipo: TipoConsentimento;
  versaoTermo: string;
  concedidoEm: Date;
  revogadoEm: Date | null;
};
