import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
} from 'class-validator';

export class MpeMappingQueryDto {
  @ApiPropertyOptional({
    description: 'Código do município utilizado pelo MPE Mapping.',
    example: '002',
  })
  @IsOptional()
  @IsString()
  municipio_codigo?: string;

  @ApiPropertyOptional({
    description: 'Ano inicial do período de consulta.',
    example: 2024,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  ano_inicio?: number;

  @ApiPropertyOptional({
    description: 'Ano final do período de consulta.',
    example: 2026,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  ano_fim?: number;
}