import { IsString, Matches } from 'class-validator';

// IDs do Prisma (cuid) e UUIDs: só letras, números, hífen e sublinhado.
const FORMATO_ID = /^[A-Za-z0-9_-]{1,40}$/;

export class CadastroParamsDto {
  @IsString()
  @Matches(FORMATO_ID, { message: 'empresaId inválido.' })
  empresaId!: string;
}

export class DocumentoParamsDto {
  @IsString()
  @Matches(FORMATO_ID, { message: 'documentoId inválido.' })
  documentoId!: string;
}
