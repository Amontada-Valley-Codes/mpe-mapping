import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

const removerEspacos = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** O que a pessoa quer fazer no Atlas. O site não pergunta mais; fica opcional. */
export const INTERESSES = [
  'ACOMPANHAR_MUNICIPIO',
  'VENDER_PARA_PREFEITURA',
  'PESQUISA',
  'OUTRO',
] as const;

export class CadastrarUsuarioLeveDto {
  @ApiProperty({ example: 'Maria da Silva' })
  @Transform(removerEspacos)
  @IsString({ message: 'Informe o seu nome.' })
  @MinLength(2, { message: 'Informe o seu nome.' })
  @MaxLength(150, { message: 'O nome deve ter no máximo 150 caracteres.' })
  nome!: string;

  @ApiProperty({ example: 'maria@email.com' })
  @Transform(removerEspacos)
  @IsEmail({}, { message: 'Informe um e-mail válido.' })
  @MaxLength(254, { message: 'O e-mail deve ter no máximo 254 caracteres.' })
  email!: string;

  @ApiProperty({ example: 'senha-forte-123', minLength: 8, maxLength: 128 })
  @IsString({ message: 'A senha deve ser informada como texto.' })
  @MinLength(8, { message: 'A senha deve ter no mínimo 8 caracteres.' })
  @MaxLength(128, { message: 'A senha deve ter no máximo 128 caracteres.' })
  senha!: string;

  @ApiProperty({
    example: '2301000',
    required: false,
    description:
      'Código do município, o mesmo da lista de municípios do Atlas. Opcional: o Gestor Público vê todos e pode não escolher.',
  })
  @IsOptional()
  @IsString({ message: 'Escolha o seu município.' })
  @Matches(/^[\w-]{1,10}$/, { message: 'Escolha o seu município.' })
  codigoMunicipio?: string;

  @ApiProperty({ enum: INTERESSES, required: false })
  @IsOptional()
  @IsIn(INTERESSES, { message: 'Escolha o que você quer fazer no Atlas.' })
  interesse?: (typeof INTERESSES)[number];

  @ApiProperty({
    required: false,
    description:
      'Aceita receber alertas por e-mail. O site não pergunta mais; sem o campo, vale falso.',
  })
  @IsOptional()
  @IsBoolean()
  aceitaAlertas?: boolean;
}

export class TokenDto {
  @ApiProperty()
  @IsString()
  @MinLength(10)
  @MaxLength(512)
  token!: string;
}
