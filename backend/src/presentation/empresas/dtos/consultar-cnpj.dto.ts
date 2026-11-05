import { IsString, Matches } from 'class-validator';

export class ConsultarCnpjDto {
  @IsString({
    message: 'O CNPJ deve ser informado como texto.',
  })
  @Matches(/^(?:\d{14}|\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})$/, {
    message: 'O CNPJ deve conter 14 dígitos, com ou sem formatação.',
  })
  cnpj!: string;
}
