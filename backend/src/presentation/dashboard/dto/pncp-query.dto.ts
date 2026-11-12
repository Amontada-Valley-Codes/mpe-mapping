import { Type } from 'class-transformer';

import { IsIn, IsInt, IsOptional, Matches, Max, Min } from 'class-validator';

/** Formatos que o serviço de dados aceita: AAAAMMDD, AAAA-MM-DD ou DD/MM/AAAA. */
const DATA = /^(\d{8}|\d{4}-\d{2}-\d{2}|\d{2}\/\d{2}\/\d{4})$/;

/** Filtros das rotas PNCP (licitações publicadas no pncp.gov.br). */
export class PncpQueryDto {
  @IsOptional()
  @Matches(/^\d{7}$/, { message: 'O código IBGE deve ter 7 dígitos.' })
  codigo_ibge?: string;

  /** Dia de publicação inicial. */
  @IsOptional()
  @Matches(DATA, { message: 'Data inicial inválida. Use AAAA-MM-DD.' })
  data_inicio?: string;

  /** Dia de publicação final (inclusivo). */
  @IsOptional()
  @Matches(DATA, { message: 'Data final inválida. Use AAAA-MM-DD.' })
  data_fim?: string;

  /** Código da modalidade (6 = pregão eletrônico). */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  modalidade?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  situacao?: number;

  @IsOptional()
  @Matches(/^\d{14}$/, { message: 'O CNPJ do órgão deve ter 14 dígitos.' })
  orgao_cnpj?: string;

  /** M municipal, E estadual, F federal, D distrital. */
  @IsOptional()
  @IsIn(['M', 'E', 'F', 'D'])
  esfera?: string;
}

export class PncpLicitacoesQueryDto extends PncpQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pagina?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  tamanho?: number;
}
