import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsString, MaxLength } from 'class-validator';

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
