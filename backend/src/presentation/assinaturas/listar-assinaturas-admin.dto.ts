import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

import type { StatusAssinatura } from '../../domain/repositories/assinatura.repository';

export class ListarAssinaturasAdminDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pagina = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limite = 20;

  @IsOptional()
  @IsIn(['PENDENTE', 'ATIVA', 'PAUSADA', 'CANCELADA'], {
    message: 'status inválido.',
  })
  status?: StatusAssinatura;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  busca?: string;
}
