import { Transform, Type } from 'class-transformer';

import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';

/** ?porte=ME vira ['ME']; ?porte=ME&porte=EPP já chega como lista. */
const comoLista = ({ value }: { value: unknown }) =>
  value === undefined ? undefined : Array.isArray(value) ? value : [value];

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

  /** Ano do orçamento do empenho. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1990)
  @Max(2100)
  exercicio?: number;

  /** Natureza da despesa (elemento): 30, 32, 35, 39, 40, 51, 52. */
  @IsOptional()
  @Transform(comoLista)
  @IsArray()
  @ArrayMaxSize(20)
  @Matches(/^\d{2}$/, { each: true, message: 'Elemento inválido.' })
  elemento?: string[];

  @IsOptional()
  @Transform(comoLista)
  @IsArray()
  @ArrayMaxSize(50)
  @Matches(/^[\w.-]{1,20}$/, { each: true, message: 'Órgão inválido.' })
  orgao?: string[];

  @IsOptional()
  @Transform(comoLista)
  @IsArray()
  @ArrayMaxSize(4)
  @IsIn(['ME', 'EPP', 'DEMAIS', 'NÃO INFORMADO'], {
    each: true,
    message: 'Porte inválido.',
  })
  porte?: string[];

  /** Agrupamento das análises que aceitam (o serviço de dados confere qual vale). */
  @IsOptional()
  @IsIn(['porte', 'classificacao', 'natureza', 'orgao'])
  por?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  top?: number;

  /** Meta de share MPE por órgão (KPI-17), em %. */
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  meta?: number;

  /** Ordem dos rankings (ranking-orgaos, ranking-municipios, ranking-funcao). */
  @IsOptional()
  @IsIn(['maiores', 'menores'])
  ordem?: 'maiores' | 'menores';

  /** Escala do heatmap-mes-natureza: R$ ou % do mês. */
  @IsOptional()
  @IsIn(['valor', 'share'])
  modo?: 'valor' | 'share';
}
