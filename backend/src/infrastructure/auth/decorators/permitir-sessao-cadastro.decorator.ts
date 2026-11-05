import { SetMetadata } from '@nestjs/common';

export const PERMITIR_SESSAO_CADASTRO_KEY = 'permitir_sessao_cadastro';

/**
 * Marca uma rota (ou controller) como parte do fluxo de cadastro.
 * Sem este decorator, o AuthGuard recusa sessões com escopo CADASTRO.
 */
export const PermitirSessaoCadastro = () =>
  SetMetadata(PERMITIR_SESSAO_CADASTRO_KEY, true);
