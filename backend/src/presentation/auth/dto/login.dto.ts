import { ApiProperty } from '@nestjs/swagger';

import {
  IsEmail,
  IsNotEmpty,
  IsString,
  MinLength,
} from 'class-validator';

export class LoginDto {
  @ApiProperty({
    description: 'E-mail utilizado para autenticação.',
    example: 'usuario@exemplo.com',
    format: 'email',
    required: true,
  })
  @IsEmail()
  email!: string;

  @ApiProperty({
    description: 'Senha utilizada para autenticação.',
    example: 'Senha123!',
    minLength: 1,
    required: true,
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(1)
  senha!: string;
}