import { ServiceUnavailableException } from '@nestjs/common';

import type { DocumentStoragePort } from '../../application/documentos/ports/document-storage.port';

/**
 * Usado quando o Cloudinary não está configurado: a aplicação sobe normalmente
 * (login, painéis, cadastro) e só as rotas de documento respondem 503.
 */
export class ArmazenamentoNaoConfiguradoProvider implements DocumentStoragePort {
  private falhar(): never {
    throw new ServiceUnavailableException(
      'O armazenamento de documentos não está configurado.',
    );
  }

  uploadPrivado(): never {
    return this.falhar();
  }

  uploadQuarentena(): never {
    return this.falhar();
  }

  promoverQuarentena(): never {
    return this.falhar();
  }

  gerarUrlAssinada(): never {
    return this.falhar();
  }

  baixar(): never {
    return this.falhar();
  }
}
