import { DocumentoRetryService } from './documento-retry.service';

describe('DocumentoRetryService', () => {
  it('deve retornar o resultado quando a operação funcionar', async () => {
    const service = new DocumentoRetryService();

    const operacao = jest.fn().mockResolvedValue('texto extraído');

    const resultado = await service.executar(operacao, 3);

    expect(resultado).toBe('texto extraído');
    expect(operacao).toHaveBeenCalledTimes(1);
  });

  it('deve repetir a operação até obter sucesso', async () => {
    const service = new DocumentoRetryService();

    const operacao = jest
      .fn()
      .mockRejectedValueOnce(new Error('falha temporária'))
      .mockResolvedValueOnce('texto extraído');

    const resultado = await service.executar(operacao, 3);

    expect(resultado).toBe('texto extraído');
    expect(operacao).toHaveBeenCalledTimes(2);
  });

  it('deve respeitar o limite de tentativas', async () => {
    const service = new DocumentoRetryService();

    const erro = new Error('falha temporária');
    const operacao = jest.fn().mockRejectedValue(erro);

    await expect(service.executar(operacao, 3)).rejects.toThrow(
      'falha temporária',
    );

    expect(operacao).toHaveBeenCalledTimes(3);
  });
});
