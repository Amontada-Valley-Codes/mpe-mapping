import { BadRequestException } from '@nestjs/common';

import { DocumentosController } from './documentos.controller';

describe('DocumentosController', () => {
  let controller: DocumentosController;

  beforeEach(() => {
    controller = new DocumentosController();
  });

  it('deve rejeitar um tipo de documento inválido', async () => {
    await expect(
      controller.enviar('TIPO_INVENTADO'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('deve aceitar um tipo de documento válido', async () => {
    await expect(
      controller.enviar('CARTAO_CNPJ'),
    ).resolves.toEqual({
      tipo: 'CARTAO_CNPJ',
    });
  });
});