import { describe, expect, it, jest } from '@jest/globals';

import {
  StatusCadastro,
  StatusDocumento,
  StatusUsuario,
  TipoDocumento,
  Perfil
} from '../../../domain/enums';

import { AuditAction } from '../../../domain/audit/audit-event';

import { FakeUnitOfWork } from '../../../testing/fakes/fake-unit-of-work';

import { AprovarCadastroService } from './aprovar-cadastro.service';

import type { GeocodingProvider } from '../../../domain/empresas/geocoding.provider';

describe('AprovarCadastroService', () => {
  const geocodingProvider: GeocodingProvider = {
    geocode: jest.fn(async () => ({
      latitude: -3.494,
      longitude: -39.578,
    })),
  };

  it('deve aprovar cadastro e registrar auditoria na mesma transação', async () => {
    const unitOfWork = new FakeUnitOfWork();

    const usuario = await unitOfWork.usuarios.criar({
      nome: 'Usuário MPE',
      email: 'mpe@teste.com',
      emailNormalizado: 'mpe@teste.com',
      senhaHash: 'hash',
      perfil: Perfil.MPE,
      status: StatusUsuario.PENDENTE,
    });

    const empresa = await unitOfWork.empresas.criar({
      usuarioId: usuario.id,

      cnpj: '12345678000190',

      razaoSocial: 'Empresa Teste LTDA',
    });

    await unitOfWork.empresas.atualizarStatus(
      empresa.id,
      StatusCadastro.EM_ANALISE,
    );

    await unitOfWork.documentos.criar({
      empresaId: empresa.id,
      tipo: TipoDocumento.CARTAO_CNPJ,
      storageKey: 'documentos/cartao-cnpj.pdf',
      nomeOriginal: 'cartao-cnpj.pdf',
      mimeType: 'application/pdf',
      tamanhoBytes: 1024,
      sha256: 'hash-cartao-cnpj',
    });

    await unitOfWork.documentos.criar({
      empresaId: empresa.id,
      tipo: TipoDocumento.CONTRATO_SOCIAL,
      storageKey: 'documentos/contrato-social.pdf',
      nomeOriginal: 'contrato-social.pdf',
      mimeType: 'application/pdf',
      tamanhoBytes: 1024,
      sha256: 'hash-contrato-social',
    });

    await unitOfWork.documentos.criar({
      empresaId: empresa.id,
      tipo: TipoDocumento.COMPROVANTE_ENDERECO,
      storageKey: 'documentos/comprovante-endereco.pdf',
      nomeOriginal: 'comprovante-endereco.pdf',
      mimeType: 'application/pdf',
      tamanhoBytes: 1024,
      sha256: 'hash-comprovante-endereco',
    });

    await unitOfWork.documentos.criar({
      empresaId: empresa.id,
      tipo: TipoDocumento.DOCUMENTO_SOCIO,
      storageKey: 'documentos/documento-socio.pdf',
      nomeOriginal: 'documento-socio.pdf',
      mimeType: 'application/pdf',
      tamanhoBytes: 1024,
      sha256: 'hash-documento-socio',
    });

    const service = new AprovarCadastroService(
      unitOfWork,
      geocodingProvider,
    );

    const resultado = await service.executar({
      empresaId: empresa.id,

      adminId: 'admin-1',

      requestId: 'request-123',
    });

    expect(resultado.statusCadastro).toBe(StatusCadastro.APROVADO);

    expect(geocodingProvider.geocode).toHaveBeenCalledTimes(1);

    expect(resultado.latitude).toBe(-3.494);
    expect(resultado.longitude).toBe(-39.578);

    const usuarioDepois = await unitOfWork.usuarios.buscarPorId(usuario.id);

    expect(usuarioDepois?.status).toBe(StatusUsuario.ATIVO);

    expect(unitOfWork.auditorias.auditorias).toHaveLength(1);

    const auditoria = unitOfWork.auditorias.auditorias[0];

    expect(auditoria.acao).toBe(AuditAction.CADASTRO_MPE_APROVADO);

    expect(auditoria.autorId).toBe('admin-1');

    expect(auditoria.entidadeId).toBe(empresa.id);

    expect(auditoria.requestId).toBe('request-123');

    expect(auditoria.dadosAntes).toEqual({
      statusCadastro: StatusCadastro.EM_ANALISE,
    });

    expect(auditoria.dadosDepois).toEqual({
      statusCadastro: StatusCadastro.APROVADO,
    });
  });

  it('deve desfazer aprovação se o registro da auditoria falhar', async () => {
    const unitOfWork = new FakeUnitOfWork();

    const usuario = await unitOfWork.usuarios.criar({
      nome: 'Usuário MPE',
      email: 'mpe@teste.com',
      emailNormalizado: 'mpe@teste.com',
      senhaHash: 'hash',
      perfil: Perfil.MPE,
      status: StatusUsuario.PENDENTE,
    });

    const empresa = await unitOfWork.empresas.criar({
      usuarioId: usuario.id,

      cnpj: '12345678000190',

      razaoSocial: 'Empresa Teste LTDA',
    });

    await unitOfWork.empresas.atualizarStatus(
      empresa.id,
      StatusCadastro.EM_ANALISE,
    );

    await unitOfWork.documentos.criar({
      empresaId: empresa.id,
      tipo: TipoDocumento.CARTAO_CNPJ,
      storageKey: 'documentos/cartao-cnpj.pdf',
      nomeOriginal: 'cartao-cnpj.pdf',
      mimeType: 'application/pdf',
      tamanhoBytes: 1024,
      sha256: 'hash-cartao-cnpj',
    });

    await unitOfWork.documentos.criar({
      empresaId: empresa.id,
      tipo: TipoDocumento.CONTRATO_SOCIAL,
      storageKey: 'documentos/contrato-social.pdf',
      nomeOriginal: 'contrato-social.pdf',
      mimeType: 'application/pdf',
      tamanhoBytes: 1024,
      sha256: 'hash-contrato-social',
    });

    await unitOfWork.documentos.criar({
      empresaId: empresa.id,
      tipo: TipoDocumento.COMPROVANTE_ENDERECO,
      storageKey: 'documentos/comprovante-endereco.pdf',
      nomeOriginal: 'comprovante-endereco.pdf',
      mimeType: 'application/pdf',
      tamanhoBytes: 1024,
      sha256: 'hash-comprovante-endereco',
    });

    await unitOfWork.documentos.criar({
      empresaId: empresa.id,
      tipo: TipoDocumento.DOCUMENTO_SOCIO,
      storageKey: 'documentos/documento-socio.pdf',
      nomeOriginal: 'documento-socio.pdf',
      mimeType: 'application/pdf',
      tamanhoBytes: 1024,
      sha256: 'hash-documento-socio',
    });

    jest
      .spyOn(unitOfWork.auditorias, 'registrar')
      .mockRejectedValueOnce(new Error('Falha ao registrar auditoria.'));

    const service = new AprovarCadastroService(
      unitOfWork,
      geocodingProvider,
    );

    await expect(
      service.executar({
        empresaId: empresa.id,

        adminId: 'admin-1',

        requestId: 'request-rollback',
      }),
    ).rejects.toThrow('Falha ao registrar auditoria.');

    const empresaDepois = await unitOfWork.empresas.buscarPorId(empresa.id);

    expect(empresaDepois?.statusCadastro).toBe(StatusCadastro.EM_ANALISE);

    expect(unitOfWork.auditorias.auditorias).toHaveLength(0);
  });

  it('deve rejeitar aprovação quando faltar um dos quatro documentos atuais', async () => {
    const unitOfWork = new FakeUnitOfWork();

    const usuario = await unitOfWork.usuarios.criar({
      nome: 'Usuário MPE',
      email: 'mpe@teste.com',
      emailNormalizado: 'mpe@teste.com',
      senhaHash: 'hash',
      perfil: Perfil.MPE,
      status: StatusUsuario.PENDENTE,
    });

    const empresa = await unitOfWork.empresas.criar({
      usuarioId: usuario.id,
      cnpj: '12345678000190',
      razaoSocial: 'Empresa Teste LTDA',
    });

    await unitOfWork.empresas.atualizarStatus(
      empresa.id,
      StatusCadastro.EM_ANALISE,
    );

    await unitOfWork.documentos.criar({
      empresaId: empresa.id,
      tipo: TipoDocumento.CARTAO_CNPJ,
      storageKey: 'documentos/cartao-cnpj.pdf',
      nomeOriginal: 'cartao-cnpj.pdf',
      mimeType: 'application/pdf',
      tamanhoBytes: 1024,
      sha256: 'hash-cartao-cnpj',
    });

    await unitOfWork.documentos.criar({
      empresaId: empresa.id,
      tipo: TipoDocumento.CONTRATO_SOCIAL,
      storageKey: 'documentos/contrato-social.pdf',
      nomeOriginal: 'contrato-social.pdf',
      mimeType: 'application/pdf',
      tamanhoBytes: 1024,
      sha256: 'hash-contrato-social',
    });

    await unitOfWork.documentos.criar({
      empresaId: empresa.id,
      tipo: TipoDocumento.COMPROVANTE_ENDERECO,
      storageKey: 'documentos/comprovante-endereco.pdf',
      nomeOriginal: 'comprovante-endereco.pdf',
      mimeType: 'application/pdf',
      tamanhoBytes: 1024,
      sha256: 'hash-comprovante-endereco',
    });

    const service = new AprovarCadastroService(
      unitOfWork,
      geocodingProvider,
    );

    await expect(
      service.executar({
        empresaId: empresa.id,
        adminId: 'admin-1',
        requestId: 'request-documento-ausente',
      }),
    ).rejects.toThrow();

    const empresaDepois = await unitOfWork.empresas.buscarPorId(empresa.id);
    const usuarioDepois = await unitOfWork.usuarios.buscarPorId(usuario.id);

    expect(empresaDepois?.statusCadastro).toBe(StatusCadastro.EM_ANALISE);
    expect(usuarioDepois?.status).toBe(StatusUsuario.PENDENTE);
    expect(unitOfWork.auditorias.auditorias).toHaveLength(0);
  });
});
