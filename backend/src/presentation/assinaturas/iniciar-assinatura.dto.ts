import { IsIn, IsOptional } from 'class-validator';

import type { Periodicidade } from '../../application/assinaturas/periodo';

const PERIODICIDADES: Periodicidade[] = ['MENSAL', 'ANUAL'];

export class IniciarAssinaturaDto {
  /** Sem o campo, a assinatura é mensal (como antes). */
  @IsOptional()
  @IsIn(PERIODICIDADES, { message: 'periodicidade deve ser MENSAL ou ANUAL.' })
  periodicidade?: Periodicidade;
}
