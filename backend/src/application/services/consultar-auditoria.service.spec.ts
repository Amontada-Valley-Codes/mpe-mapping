import {
  describe,
  expect,
  it,
} from '@jest/globals';

import { Perfil } from '../../domain/enums';

import {
  FakeAuditoriaRepository,
} from '../../testing/fakes/fake-auditoria.repository';

import {
  AcessoAuditoriaNegadoError,
  ConsultarAuditoriaService,
} from './consultar-auditoria.service';

describe('ConsultarAuditoriaService', () => {
  it('deve permitir consulta para ADMIN', async () => {
    const repository =
      new FakeAuditoriaRepository();

    const service =
      new ConsultarAuditoriaService(
        repository,
      );

    const resultado =
      await service.executar({
        perfilSolicitante:
          Perfil.ADMIN,

        pagina: 1,
        limite: 20,
      });

    expect(resultado.pagina)
      .toBe(1);

    expect(resultado.limite)
      .toBe(20);
  });

  it('deve impedir consulta para GESTOR', async () => {
    const repository =
      new FakeAuditoriaRepository();

    const service =
      new ConsultarAuditoriaService(
        repository,
      );

    await expect(
      service.executar({
        perfilSolicitante:
          Perfil.GESTOR,
      }),
    ).rejects.toBeInstanceOf(
      AcessoAuditoriaNegadoError,
    );
  });

  it('deve impedir consulta para MPE', async () => {
    const repository =
      new FakeAuditoriaRepository();

    const service =
      new ConsultarAuditoriaService(
        repository,
      );

    await expect(
      service.executar({
        perfilSolicitante:
          Perfil.MPE,
      }),
    ).rejects.toBeInstanceOf(
      AcessoAuditoriaNegadoError,
    );
  });

  it('deve limitar paginação a no máximo 100 registros', async () => {
    const repository =
      new FakeAuditoriaRepository();

    const service =
      new ConsultarAuditoriaService(
        repository,
      );

    const resultado =
      await service.executar({
        perfilSolicitante:
          Perfil.ADMIN,

        pagina: 0,
        limite: 500,
      });

    expect(resultado.pagina)
      .toBe(1);

    expect(resultado.limite)
      .toBe(100);
  });
});