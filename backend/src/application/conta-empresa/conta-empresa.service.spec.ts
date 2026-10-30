import type { ContaEmpresaRepository } from '../../domain/repositories/conta-empresa.repository';
import { ContaEmpresaService } from './conta-empresa.service';
import { ETIQUETAS, LIMITE_ETIQUETAS } from './etiquetas';

function montar() {
  const substituirEtiquetas = jest.fn();
  const repositorio: jest.Mocked<ContaEmpresaRepository> = {
    listarEtiquetas: jest.fn().mockResolvedValue([]),
    substituirEtiquetas,
  };
  return { service: new ContaEmpresaService(repositorio), substituirEtiquetas };
}

describe('ContaEmpresaService', () => {
  it('aceita só etiquetas da lista e sem repetir', async () => {
    const { service, substituirEtiquetas } = montar();
    await service.salvarEtiquetas('u1', [ETIQUETAS[0], ` ${ETIQUETAS[0]} `]);
    expect(substituirEtiquetas).toHaveBeenCalledWith('u1', [ETIQUETAS[0]]);
    await expect(
      service.salvarEtiquetas('u1', ['Qualquer coisa']),
    ).rejects.toThrow('fora da lista');
  });

  it('respeita o limite de etiquetas', async () => {
    const { service } = montar();
    await expect(
      service.salvarEtiquetas('u1', ETIQUETAS.slice(0, LIMITE_ETIQUETAS + 1)),
    ).rejects.toThrow(`até ${LIMITE_ETIQUETAS}`);
  });
});
