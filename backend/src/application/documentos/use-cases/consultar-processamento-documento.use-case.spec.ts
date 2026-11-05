import { describe, expect, it } from '@jest/globals';

import { AppError } from '../../../common/errors/app-error';
import {
  Perfil,
  StatusCadastro,
  StatusDocumento,
  StatusUsuario,
  TipoDocumento,
} from '../../../domain/enums';
import { FakeUnitOfWork } from '../../../testing/fakes/fake-unit-of-work';
import { montarJobIdDocumento } from '../processamento/job-id';
import { ConsultarProcessamentoDocumentoUseCase } from './consultar-processamento-documento.use-case';

async function criarEmpresa(unitOfWork: FakeUnitOfWork, sufixo: string) {
  const usuario = await unitOfWork.usuarios.criar({
    nome: `Usuario ${sufixo}`,
    email: `u-${sufixo}@empresa.com`,
    emailNormalizado: `u-${sufixo}@empresa.com`,
    senhaHash: 'hash',
    perfil: Perfil.MPE,
    status: StatusUsuario.ATIVO,
  });

  const empresa = await unitOfWork.empresas.criar({
    usuarioId: usuario.id,
    cnpj: sufixo === 'a' ? '11222333000181' : '22333444000172',
    razaoSocial: `Empresa ${sufixo}`,
    nomeFantasia: `Empresa ${sufixo}`,
    situacaoCadastral: 'Ativa',
    cep: '60000000',
    logradouro: 'Rua Teste',
    numero: '100',
    bairro: 'Centro',
    municipio: 'Fortaleza',
    uf: 'CE',
    statusCadastro: StatusCadastro.PROCESSANDO,
  });

  const documento = await unitOfWork.documentos.criar({
    empresaId: empresa.id,
    tipo: TipoDocumento.CARTAO_CNPJ,
    storageKey: `quarantine/${sufixo}`,
    nomeOriginal: 'arquivo.pdf',
    mimeType: 'application/pdf',
    tamanhoBytes: 10,
    sha256: 'a'.repeat(64),
    versao: 1,
    atual: true,
  });

  await unitOfWork.processamentos.criar({
    documentoId: documento.id,
    versao: 1,
    jobId: montarJobIdDocumento(documento.id, 1),
  });

  return { usuario, empresa, documento };
}

async function criarCenario() {
  const unitOfWork = new FakeUnitOfWork();
  const a = await criarEmpresa(unitOfWork, 'a');
  const b = await criarEmpresa(unitOfWork, 'b');
  const useCase = new ConsultarProcessamentoDocumentoUseCase(unitOfWork);

  return { unitOfWork, a, b, useCase };
}

describe('ConsultarProcessamentoDocumentoUseCase', () => {
  it('devolve o andamento do documento da própria empresa', async () => {
    const c = await criarCenario();
    await c.unitOfWork.documentos.atualizarStatus(c.a.documento.id, StatusDocumento.EM_QUARENTENA);

    const inicio = new Date('2026-10-30T12:00:00Z');
    await c.unitOfWork.processamentos.registrarTentativa(c.a.documento.id, 1, inicio);

    const resultado = await c.useCase.executar({
      documentoId: c.a.documento.id,
      usuarioId: c.a.usuario.id,
      perfil: Perfil.MPE,
    });

    expect(resultado).toEqual({
      documentoId: c.a.documento.id,
      tipo: TipoDocumento.CARTAO_CNPJ,
      versao: 1,
      atual: true,
      status: StatusDocumento.EM_QUARENTENA,
      iniciadoEm: inicio,
      concluidoEm: null,
      mensagemErro: null,
    });
  });

  it('só expõe os campos necessários (nada do BullMQ nem do armazenamento)', async () => {
    const c = await criarCenario();

    const resultado = await c.useCase.executar({
      documentoId: c.a.documento.id,
      usuarioId: c.a.usuario.id,
      perfil: Perfil.MPE,
    });

    expect(Object.keys(resultado).sort()).toEqual([
      'atual',
      'concluidoEm',
      'documentoId',
      'iniciadoEm',
      'mensagemErro',
      'status',
      'tipo',
      'versao',
    ]);
  });

  it('nega, como "não encontrado", o documento de outra empresa', async () => {
    const c = await criarCenario();

    const erro = await c.useCase
      .executar({
        documentoId: c.b.documento.id,
        usuarioId: c.a.usuario.id,
        perfil: Perfil.MPE,
      })
      .catch((e: unknown) => e);

    expect(erro).toBeInstanceOf(AppError);
    expect((erro as AppError).statusCode).toBe(404);
  });

  it('nega quando o usuário não tem empresa', async () => {
    const c = await criarCenario();

    await expect(
      c.useCase.executar({
        documentoId: c.a.documento.id,
        usuarioId: 'sem-empresa',
        perfil: Perfil.MPE,
      }),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it.each([Perfil.ADMIN, Perfil.GESTOR])('%s enxerga o documento de qualquer empresa', async (perfil) => {
    const c = await criarCenario();

    const resultado = await c.useCase.executar({
      documentoId: c.b.documento.id,
      usuarioId: 'qualquer-usuario',
      perfil,
    });

    expect(resultado.documentoId).toBe(c.b.documento.id);
  });

  it('documento inexistente é 404 até para ADMIN', async () => {
    const c = await criarCenario();

    await expect(
      c.useCase.executar({ documentoId: 'nao-existe', usuarioId: 'x', perfil: Perfil.ADMIN }),
    ).rejects.toMatchObject({ statusCode: 404, code: 'DOCUMENTO_NAO_ENCONTRADO' });
  });

  describe('mensagem de erro segura', () => {
    async function consultarCom(status: StatusDocumento, erroCodigo: string | null) {
      const c = await criarCenario();
      await c.unitOfWork.documentos.atualizarStatus(c.a.documento.id, status);

      if (erroCodigo) {
        await c.unitOfWork.processamentos.registrarFalha(c.a.documento.id, {
          tipo: 'DEFINITIVA',
          codigo: erroCodigo,
        });
      }

      return c.useCase.executar({
        documentoId: c.a.documento.id,
        usuarioId: c.a.usuario.id,
        perfil: Perfil.MPE,
      });
    }

    it('FALHOU mostra a mensagem do código, nunca o código interno', async () => {
      const resultado = await consultarCom(StatusDocumento.FALHOU, 'PDF_INVALIDO');

      expect(resultado.mensagemErro).toContain('PDF');
      expect(resultado.mensagemErro).not.toContain('PDF_INVALIDO');
    });

    it('FALHOU com código desconhecido cai na mensagem genérica', async () => {
      const resultado = await consultarCom(StatusDocumento.FALHOU, 'DETALHE_INTERNO');

      expect(resultado.mensagemErro).not.toContain('DETALHE_INTERNO');
      expect(resultado.mensagemErro).not.toBeNull();
    });

    it('FALHOU sem código registrado ainda tem mensagem', async () => {
      expect((await consultarCom(StatusDocumento.FALHOU, null)).mensagemErro).not.toBeNull();
    });

    it('ILEGIVEL pede um documento mais nítido', async () => {
      expect((await consultarCom(StatusDocumento.ILEGIVEL, null)).mensagemErro).toContain('nítida');
    });

    it('REJEITADO informa a recusa pela verificação de segurança', async () => {
      expect((await consultarCom(StatusDocumento.REJEITADO, 'ARQUIVO_REJEITADO')).mensagemErro).toContain(
        'segurança',
      );
    });

    it.each([
      StatusDocumento.EM_QUARENTENA,
      StatusDocumento.EXTRAINDO_TEXTO,
      StatusDocumento.LIDO,
    ])('%s não mostra erro', async (status) => {
      expect((await consultarCom(status, null)).mensagemErro).toBeNull();
    });

    it('falha temporária ainda em retentativa não aparece para o usuário', async () => {
      const c = await criarCenario();
      await c.unitOfWork.documentos.atualizarStatus(c.a.documento.id, StatusDocumento.EXTRAINDO_TEXTO);
      await c.unitOfWork.processamentos.registrarFalha(c.a.documento.id, {
        tipo: 'TEMPORARIA',
        codigo: 'ERRO_TRANSITORIO',
      });

      const resultado = await c.useCase.executar({
        documentoId: c.a.documento.id,
        usuarioId: c.a.usuario.id,
        perfil: Perfil.MPE,
      });

      expect(resultado.mensagemErro).toBeNull();
    });
  });

  it('indica quando a versão consultada já foi substituída', async () => {
    const c = await criarCenario();
    await c.unitOfWork.documentos.marcarComoNaoAtual(c.a.documento.id);

    const resultado = await c.useCase.executar({
      documentoId: c.a.documento.id,
      usuarioId: c.a.usuario.id,
      perfil: Perfil.MPE,
    });

    expect(resultado.atual).toBe(false);
  });

  it('documento sem registro de processamento (legado) responde sem datas', async () => {
    const c = await criarCenario();
    c.unitOfWork.processamentos.processamentos.length = 0;

    const resultado = await c.useCase.executar({
      documentoId: c.a.documento.id,
      usuarioId: c.a.usuario.id,
      perfil: Perfil.MPE,
    });

    expect(resultado.iniciadoEm).toBeNull();
    expect(resultado.concluidoEm).toBeNull();
  });
});
