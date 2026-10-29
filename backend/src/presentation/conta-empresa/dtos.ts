import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsString,
  MaxLength,
} from 'class-validator';

export class ImportarAcompanhadasDto {
  @ApiProperty({
    example: ['001', '008'],
    description: 'Ids salvos no navegador.',
  })
  @IsArray()
  @ArrayMaxSize(500)
  @IsString({ each: true })
  @MaxLength(120, { each: true })
  ids!: string[];
}

export class SalvarEtiquetasDto {
  @ApiProperty({
    example: ['Software e sistemas', 'Informática e equipamentos'],
  })
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  etiquetas!: string[];
}

export class SalvarPreferenciaAlertaDto {
  @ApiProperty({ enum: ['DIARIA', 'SEMANAL', 'DESLIGADA'] })
  @IsIn(['DIARIA', 'SEMANAL', 'DESLIGADA'])
  frequencia!: 'DIARIA' | 'SEMANAL' | 'DESLIGADA';

  @ApiProperty({ description: 'Avisar 3 dias antes do prazo.' })
  @IsBoolean()
  aviso3Dias!: boolean;

  @ApiProperty({ description: 'Avisar 1 dia antes do prazo.' })
  @IsBoolean()
  aviso1Dia!: boolean;
}
