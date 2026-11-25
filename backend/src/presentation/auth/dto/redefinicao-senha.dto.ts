import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

import { SenhaForte } from '../../../common/validation/senha-forte.decorator';

const removerEspacos = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class EsqueciSenhaDto {
  @ApiProperty({ example: 'maria@email.com' })
  @Transform(removerEspacos)
  @IsEmail({}, { message: 'Informe um e-mail válido.' })
  @MaxLength(254, { message: 'O e-mail deve ter no máximo 254 caracteres.' })
  email!: string;
}

export class RedefinirSenhaDto {
  @ApiProperty({ description: 'Token do link enviado por e-mail.' })
  @IsString()
  @MinLength(10)
  @MaxLength(512)
  token!: string;

  // Mesma regra do cadastro.
  @ApiProperty({ example: 'Senha-forte-123', minLength: 8, maxLength: 128 })
  @SenhaForte()
  senha!: string;
}
