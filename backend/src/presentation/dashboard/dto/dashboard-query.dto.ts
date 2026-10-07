import { Type } from 'class-transformer';

import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class DashboardQueryDto {
  @IsOptional()
  @IsString()
  municipio_codigo?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1990)
  @Max(2100)
  ano_inicio?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1990)
  @Max(2100)
  ano_fim?: number;
}