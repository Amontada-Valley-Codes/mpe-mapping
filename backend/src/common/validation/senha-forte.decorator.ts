import { applyDecorators } from '@nestjs/common';
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

/**
 * Senha forte: 8 a 128 caracteres, com letra maiúscula, minúscula, número e
 * símbolo. Vale onde a senha é criada ou trocada; o login aceita as antigas.
 * A mesma regra está no site (shared/lib/senha.ts).
 */
export const SenhaForte = () =>
  applyDecorators(
    IsString({ message: 'A senha deve ser informada como texto.' }),
    MinLength(8, { message: 'A senha precisa ter pelo menos 8 caracteres.' }),
    MaxLength(128, { message: 'A senha pode ter no máximo 128 caracteres.' }),
    Matches(/\p{Lu}/u, { message: 'A senha precisa de uma letra maiúscula.' }),
    Matches(/\p{Ll}/u, { message: 'A senha precisa de uma letra minúscula.' }),
    Matches(/\p{N}/u, { message: 'A senha precisa de um número.' }),
    Matches(/[^\p{L}\p{N}]/u, {
      message: 'A senha precisa de um símbolo (ex.: ! @ # $).',
    }),
  );
