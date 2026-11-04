import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';

export class ConfigurarLimiteDiarioDto {
  @ApiProperty({
    example: 100,
    description:
      'Quantidade máxima de mensagens que a empresa pode enviar por dia.',
    minimum: 0,
  })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  limiteDiario!: number;
}
