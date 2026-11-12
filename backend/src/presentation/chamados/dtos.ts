import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, Length } from 'class-validator';

import {
  CATEGORIAS_CHAMADO,
  type CategoriaChamado,
} from '../../domain/repositories/chamado.repository';

const STATUS = ['ABERTO', 'EM_ANDAMENTO', 'RESOLVIDO'] as const;
type Status = (typeof STATUS)[number];

export class AbrirChamadoDto {
  // Opcional para quem ainda não manda (vira dúvida); a tela sempre manda.
  @ApiProperty({ enum: CATEGORIAS_CHAMADO, required: false, default: 'DUVIDA' })
  @IsOptional()
  @IsIn(CATEGORIAS_CHAMADO)
  categoria?: CategoriaChamado;

  @ApiProperty({ example: 'Não consigo baixar o relatório' })
  @IsString()
  @Length(3, 150)
  assunto!: string;

  @ApiProperty({ example: 'Ao clicar em Baixar PDF aparece um erro.' })
  @IsString()
  @Length(3, 4000)
  texto!: string;
}

export class ResponderChamadoDto {
  @ApiProperty()
  @IsString()
  @Length(1, 4000)
  texto!: string;
}

export class StatusChamadoDto {
  @ApiProperty({ enum: STATUS })
  @IsIn(STATUS)
  status!: Status;
}

export class FiltroChamadosDto {
  @ApiProperty({ enum: STATUS, required: false })
  @IsOptional()
  @IsIn(STATUS)
  status?: Status;
}
