import {
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class ConfirmarCadastroEmpresaDto {
  @IsString({
    message: 'O CNPJ deve ser informado como texto.',
  })
  @Matches(/^(?:\d{14}|\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})$/, {
    message: 'O CNPJ deve conter 14 dígitos, com ou sem formatação.',
  })
  cnpj!: string;

  @IsString({
    message: 'A razão social deve ser informada como texto.',
  })
  @MinLength(1, {
    message: 'A razão social é obrigatória.',
  })
  @MaxLength(255)
  razaoSocial!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  nomeFantasia?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  situacaoCadastral?: string;

  @IsOptional()
  @IsString()
  @MaxLength(8)
  cep?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  logradouro?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  numero?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  complemento?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  bairro?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  municipio?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  codigoMunicipio?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z]{2}$/)
  uf?: string;
}
