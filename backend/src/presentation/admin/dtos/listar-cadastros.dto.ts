import { Transform, Type } from 'class-transformer';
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
  // Aceita um status ou vários separados por vírgula: ?status=RASCUNHO,PROCESSANDO
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.split(',').map((v) => v.trim()) : value,
  )
  @IsEnum(StatusCadastro, { each: true, message: 'status inválido.' })
  status?: StatusCadastro[];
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
