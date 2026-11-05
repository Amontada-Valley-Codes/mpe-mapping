import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

const removerEspacos = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class IniciarCadastroMpeDto {
  @ApiProperty({ example: 'Maria da Silva' })
  @Transform(removerEspacos)
  @IsString({ message: 'O nome do responsável deve ser informado como texto.' })
  @MinLength(2, { message: 'O nome do responsável é obrigatório.' })
  @MaxLength(150, {
    message: 'O nome do responsável deve ter no máximo 150 caracteres.',
  })
  responsavelNome!: string;

  @ApiProperty({ example: 'responsavel@empresa.com.br' })
  @Transform(removerEspacos)
  @IsEmail({}, { message: 'Informe um e-mail válido.' })
  @MaxLength(254, { message: 'O e-mail deve ter no máximo 254 caracteres.' })
  email!: string;

  @ApiProperty({ example: 'senha-forte-123', minLength: 8, maxLength: 128 })
  @IsString({ message: 'A senha deve ser informada como texto.' })
  @MinLength(8, { message: 'A senha deve ter no mínimo 8 caracteres.' })
  @MaxLength(128, { message: 'A senha deve ter no máximo 128 caracteres.' })
  senha!: string;

  @ApiProperty({ example: '11222333000181' })
  @IsString({ message: 'O CNPJ deve ser informado como texto.' })
  @Matches(/^(?:\d{14}|\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})$/, {
    message: 'O CNPJ deve conter 14 dígitos, com ou sem formatação.',
  })
  cnpj!: string;
}
