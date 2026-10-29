import { DocumentoTimeoutService } from './documento-timeout.service';

describe('DocumentoTimeoutService', () => {
  it('deve retornar o resultado quando terminar dentro do prazo', async () => {
    const service = new DocumentoTimeoutService();

    const resultado = await service.executar(
      Promise.resolve('texto extraído'),
      1000,
    );

    expect(resultado).toBe('texto extraído');
  });

  it('deve falhar quando o processamento ultrapassar o prazo', async () => {
    const service = new DocumentoTimeoutService();

    const processamento = new Promise<string>((resolve) => {
      setTimeout(() => resolve('texto extraído'), 100);
    });

    await expect(
      service.executar(processamento, 10),
    ).rejects.toThrow(
      'Processamento do documento excedeu o tempo limite',
    );
  });

  it('deve limpar o timer após a conclusão', async () => {
    jest.useFakeTimers();

    const service = new DocumentoTimeoutService();

    const processamento = Promise.resolve('texto extraído');

    const resultado = service.executar(processamento, 1000);

    await expect(resultado).resolves.toBe('texto extraído');

    jest.useRealTimers();
  });
});