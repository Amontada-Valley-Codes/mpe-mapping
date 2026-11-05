import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsString, Matches, MaxLength } from 'class-validator';

import { FrequenciaAlerta } from '../../../domain/enums';

/** Ex.: 07954480000179-1-025006/2026 (CNPJ do órgão, tipo, sequencial e ano). */
const NUMERO_CONTROLE_PNCP = /^\d{14}-\d{1,3}-\d{1,10}\/\d{4}$/;

const removerEspacos = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class AtualizarPreferenciaAlertaDto {
  @ApiProperty({ example: true })
  @IsBoolean({
    message: 'Informe se os alertas estão ligados (true ou false).',
  })
  ativo!: boolean;

  @ApiProperty({ enum: Object.values(FrequenciaAlerta), example: 'DIARIA' })
  @IsIn(Object.values(FrequenciaAlerta), {
    message: 'A frequência deve ser DIARIA ou SEMANAL.',
  })
  frequencia!: FrequenciaAlerta;
}

export class NumeroControlePncpDto {
  @ApiProperty({ example: '07954480000179-1-025006/2026' })
  @Transform(removerEspacos)
  @IsString({ message: 'O número de controle deve ser informado como texto.' })
  @MaxLength(60, {
    message: 'O número de controle deve ter no máximo 60 caracteres.',
  })
  @Matches(NUMERO_CONTROLE_PNCP, {
    message:
      'O número de controle deve seguir o formato 00000000000000-1-000000/0000.',
  })
  numeroControlePncp!: string;
}
