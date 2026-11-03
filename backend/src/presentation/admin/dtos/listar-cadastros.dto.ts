import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

import { StatusCadastro } from '../../../domain/enums';

export class ListarPendentesDto {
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
  limite = 10;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  busca?: string;
}

export class ListarCadastrosDto extends ListarPendentesDto {
  @IsOptional()
  @IsEnum(StatusCadastro, { message: 'status inválido.' })
  status?: StatusCadastro;
}

export class ListarHistoricoDto {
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
}
