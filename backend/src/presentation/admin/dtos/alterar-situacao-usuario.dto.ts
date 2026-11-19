import { IsBoolean } from 'class-validator';

export class AlterarSituacaoUsuarioDto {
  @IsBoolean({ message: 'ativo precisa ser true ou false.' })
  ativo!: boolean;
}
