import { Transform } from 'class-transformer';
import { IsEnum, IsNotEmpty, IsString, MaxLength } from 'class-validator';

import { TipoDocumento } from '../../../domain/enums';

const aparar = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class RejeitarCadastroDto {
  @Transform(aparar)
  @IsString()
  @IsNotEmpty({ message: 'Informe a justificativa da rejeição.' })
  @MaxLength(500)
  motivo!: string;
}

export class SolicitarCorrecaoDto {
  @IsEnum(TipoDocumento, { message: 'tipoDocumento inválido.' })
  tipoDocumento!: TipoDocumento;

  @Transform(aparar)
  @IsString()
  @IsNotEmpty({ message: 'Informe o motivo da correção.' })
  @MaxLength(500)
  motivo!: string;
}
