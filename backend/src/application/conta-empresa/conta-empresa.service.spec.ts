import { BadRequestException } from '@nestjs/common';
import type { ContaEmpresaRepository } from '../../domain/repositories/conta-empresa.repository';
import {
  ContaEmpresaService,
  PREFERENCIA_PADRAO,
} from './conta-empresa.service';
import { ETIQUETAS, LIMITE_ETIQUETAS } from './etiquetas';

function montar() {
  const importarAcompanhadas = jest.fn();
  const substituirEtiquetas = jest.fn();
  const repositorio: jest.Mocked<ContaEmpresaRepository> = {
    listarAcompanhadas: jest.fn().mockResolvedValue(['001']),
    acompanhar: jest.fn(),
    deixarDeAcompanhar: jest.fn(),
    importarAcompanhadas,
    listarEtiquetas: jest.fn().mockResolvedValue([]),
    substituirEtiquetas,
    buscarPreferenciaAlerta: jest.fn().mockResolvedValue(null),
    salvarPreferenciaAlerta: jest.fn(),
  };
  return {
    service: new ContaEmpresaService(repositorio),
    importarAcompanhadas,
    substituirEtiquetas,
  };
}

describe('ContaEmpresaService', () => {
  it('importa ids do navegador sem repetir', async () => {
    const { service, importarAcompanhadas } = montar();
    await service.importarAcompanhadas('u1', ['001', '002', '001']);
    expect(importarAcompanhadas).toHaveBeenCalledWith('u1', ['001', '002']);
  });

  it('recusa id de oportunidade com caracteres estranhos', async () => {
    const { service } = montar();
    await expect(service.acompanhar('u1', '<script>')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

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

  it('sem preferência salva, usa o padrão (diário, 3 e 1 dia)', async () => {
    const { service } = montar();
    expect(await service.preferenciaAlerta('u1')).toEqual(PREFERENCIA_PADRAO);
  });
});
