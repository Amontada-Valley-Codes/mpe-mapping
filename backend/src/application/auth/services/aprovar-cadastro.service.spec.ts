import { jest } from '@jest/globals';

import { AuditAction } from '../../../domain/audit/audit-event';
import type { GeocodingProvider } from '../../../domain/empresas/geocoding.provider';
import {
  StatusCadastro,
  StatusDocumento,
  StatusUsuario,
  TipoDecisaoCadastro,
  TipoDocumento,
} from '../../../domain/enums';
import { FakeEmailSender } from '../../../infrastructure/providers/fake-email-sender';
import { semearCadastro } from '../../../testing/builders/cadastro-admin.builder';
import { FakeUnitOfWork } from '../../../testing/fakes/fake-unit-of-work';
import {
  CadastroNaoEncontradoAdminError,
  DecisaoConcorrenteError,
  DocumentosObrigatoriosPendentesError,
  TransicaoCadastroInvalidaError,
} from '../errors/cadastro-admin.errors';
import { AprovarCadastroService } from './aprovar-cadastro.service';
import { NotificacoesCadastroService } from './notificacoes-cadastro.service';

describe('AprovarCadastroService', () => {
  let unitOfWork: FakeUnitOfWork;
  let email: FakeEmailSender;
  let geocode: jest.Mock<GeocodingProvider['geocode']>;
  let service: AprovarCadastroService;

  beforeEach(() => {
    unitOfWork = new FakeUnitOfWork();
    email = new FakeEmailSender();
    geocode = jest.fn<GeocodingProvider['geocode']>().mockResolvedValue({
      latitude: -3.73,
      longitude: -38.52,
    });

    service = new AprovarCadastroService(
      unitOfWork,
      { geocode },
      new NotificacoesCadastroService(unitOfWork, email),
    );
  });

  const aprovar = (empresaId: string, adminId: string) =>
    service.executar({ empresaId, adminId, requestId: 'req-1' });

  it('aprova, ativa o MPE e registra decisão, auditoria e notificação', async () => {
    const { admin, empresa, usuarioMpe } = semearCadastro(unitOfWork);

    const resultado = await aprovar(empresa.id, admin.id);

    expect(resultado).toMatchObject({
      empresaId: empresa.id,
      statusCadastro: StatusCadastro.APROVADO,
      jaAprovado: false,
      geolocalizacao: 'ATUALIZADA',
    });

    expect(unitOfWork.empresas.empresas[0]).toMatchObject({
      statusCadastro: StatusCadastro.APROVADO,
      latitude: -3.73,
      longitude: -38.52,
    });
    expect(unitOfWork.usuarios.usuarios.find((u) => u.id === usuarioMpe.id)?.status).toBe(
      StatusUsuario.ATIVO,
    );

    expect(unitOfWork.decisoes.decisoes).toEqual([
      expect.objectContaining({
        id: resultado.decisaoId,
        empresaId: empresa.id,
        autorId: admin.id,
        tipo: TipoDecisaoCadastro.APROVAR,
        statusAnterior: StatusCadastro.EM_ANALISE,
        statusNovo: StatusCadastro.APROVADO,
        requestId: 'req-1',
      }),
    ]);

    expect(unitOfWork.auditorias.auditorias).toEqual([
      expect.objectContaining({
        autorId: admin.id,
        acao: AuditAction.CADASTRO_MPE_APROVADO,
        entidadeId: empresa.id,
        requestId: 'req-1',
        dadosAntes: { statusCadastro: StatusCadastro.EM_ANALISE },
        dadosDepois: { statusCadastro: StatusCadastro.APROVADO },
      }),
    ]);

    expect(email.enviados).toHaveLength(1);
    expect(email.enviados[0]).toMatchObject({
      para: usuarioMpe.email,
      assunto: 'Seu cadastro foi aprovado',
    });
    expect(unitOfWork.notificacoesCadastro.notificacoes[0].enviadoEm).toBeInstanceOf(Date);
  });

  it('é idempotente: repetir a aprovação não gera decisão, auditoria nem e-mail', async () => {
    const { admin, empresa } = semearCadastro(unitOfWork);

    await aprovar(empresa.id, admin.id);
    const repetido = await aprovar(empresa.id, admin.id);

    expect(repetido).toMatchObject({
      statusCadastro: StatusCadastro.APROVADO,
      jaAprovado: true,
      decisaoId: null,
    });
    expect(unitOfWork.decisoes.decisoes).toHaveLength(1);
    expect(unitOfWork.auditorias.auditorias).toHaveLength(1);
    expect(email.enviados).toHaveLength(1);
  });

  it('exige os quatro documentos atuais', async () => {
    const { admin, empresa } = semearCadastro(unitOfWork, {
      tiposPresentes: [TipoDocumento.CARTAO_CNPJ, TipoDocumento.CONTRATO_SOCIAL],
    });

    const erro = await aprovar(empresa.id, admin.id).catch((e: unknown) => e);

    expect(erro).toBeInstanceOf(DocumentosObrigatoriosPendentesError);
    expect((erro as DocumentosObrigatoriosPendentesError).safeDetails).toEqual([
      { field: TipoDocumento.COMPROVANTE_ENDERECO, message: 'Documento não enviado.' },
      { field: TipoDocumento.DOCUMENTO_SOCIO, message: 'Documento não enviado.' },
    ]);
    expect(unitOfWork.empresas.empresas[0].statusCadastro).toBe(StatusCadastro.EM_ANALISE);
    expect(unitOfWork.decisoes.decisoes).toHaveLength(0);
  });

  it.each([
    StatusDocumento.ILEGIVEL,
    StatusDocumento.FALHOU,
    StatusDocumento.REJEITADO,
    StatusDocumento.EM_QUARENTENA,
    StatusDocumento.EXTRAINDO_TEXTO,
  ])('não aprova com documento atual em %s', async (statusDocumento) => {
    const { admin, empresa, documentos } = semearCadastro(unitOfWork);
    documentos[0].status = statusDocumento;

    await expect(aprovar(empresa.id, admin.id)).rejects.toBeInstanceOf(
      DocumentosObrigatoriosPendentesError,
    );
    expect(unitOfWork.empresas.empresas[0].statusCadastro).toBe(StatusCadastro.EM_ANALISE);
  });

  it('ignora versões antigas: só a versão atual conta', async () => {
    const { admin, empresa, documentos } = semearCadastro(unitOfWork);
    documentos[0].atual = false;
    documentos[0].status = StatusDocumento.ILEGIVEL;
    unitOfWork.documentos.documentos.push({
      ...documentos[0],
      id: 'documento-v2',
      versao: 2,
      atual: true,
      status: StatusDocumento.LIDO,
    });

    await expect(aprovar(empresa.id, admin.id)).resolves.toMatchObject({
      statusCadastro: StatusCadastro.APROVADO,
    });
  });

  it.each([
    StatusCadastro.RASCUNHO,
    StatusCadastro.DOCUMENTOS_PENDENTES,
    StatusCadastro.PROCESSANDO,
    StatusCadastro.CORRECAO_NECESSARIA,
    StatusCadastro.REJEITADO,
    StatusCadastro.BLOQUEADO,
  ])('recusa aprovar a partir de %s', async (statusCadastro) => {
    const { admin, empresa } = semearCadastro(unitOfWork, { statusCadastro });

    await expect(aprovar(empresa.id, admin.id)).rejects.toBeInstanceOf(
      TransicaoCadastroInvalidaError,
    );
    expect(unitOfWork.empresas.empresas[0].statusCadastro).toBe(statusCadastro);
    expect(unitOfWork.auditorias.auditorias).toHaveLength(0);
  });

  it('responde que o cadastro não existe', async () => {
    await expect(aprovar('inexistente', 'admin-1')).rejects.toBeInstanceOf(
      CadastroNaoEncontradoAdminError,
    );
  });

  it('desfaz tudo quando a auditoria falha', async () => {
    const { admin, empresa, usuarioMpe } = semearCadastro(unitOfWork);
    jest
      .spyOn(unitOfWork.auditorias, 'registrar')
      .mockRejectedValueOnce(new Error('falha de auditoria'));

    await expect(aprovar(empresa.id, admin.id)).rejects.toThrow('falha de auditoria');

    expect(unitOfWork.empresas.empresas[0].statusCadastro).toBe(StatusCadastro.EM_ANALISE);
    expect(unitOfWork.usuarios.usuarios.find((u) => u.id === usuarioMpe.id)?.status).toBe(
      StatusUsuario.PENDENTE,
    );
    expect(unitOfWork.decisoes.decisoes).toHaveLength(0);
    expect(unitOfWork.notificacoesCadastro.notificacoes).toHaveLength(0);
    expect(email.enviados).toHaveLength(0);
    expect(geocode).not.toHaveBeenCalled();
  });

  it('mantém a aprovação quando a geocodificação falha e refaz na repetição', async () => {
    const { admin, empresa } = semearCadastro(unitOfWork);
    geocode.mockRejectedValueOnce(new Error('Google fora do ar'));

    const primeira = await aprovar(empresa.id, admin.id);

    expect(primeira).toMatchObject({
      statusCadastro: StatusCadastro.APROVADO,
      geolocalizacao: 'PENDENTE',
    });
    expect(unitOfWork.empresas.empresas[0]).toMatchObject({
      statusCadastro: StatusCadastro.APROVADO,
      latitude: null,
    });

    const repetida = await aprovar(empresa.id, admin.id);

    expect(repetida).toMatchObject({ jaAprovado: true, geolocalizacao: 'ATUALIZADA' });
    expect(unitOfWork.empresas.empresas[0].latitude).toBe(-3.73);
    expect(unitOfWork.decisoes.decisoes).toHaveLength(1);
  });

  it('mantém a aprovação quando o e-mail falha e deixa a notificação pendente', async () => {
    const { admin, empresa } = semearCadastro(unitOfWork);
    jest.spyOn(email, 'enviar').mockRejectedValueOnce(new Error('smtp fora'));

    await expect(aprovar(empresa.id, admin.id)).resolves.toMatchObject({
      statusCadastro: StatusCadastro.APROVADO,
    });

    const [notificacao] = unitOfWork.notificacoesCadastro.notificacoes;

    expect(notificacao).toMatchObject({ enviadoEm: null, tentativas: 1 });
    expect(unitOfWork.empresas.empresas[0].statusCadastro).toBe(StatusCadastro.APROVADO);
  });

  it('recusa quando outra decisão chegou entre a leitura e a escrita', async () => {
    const { admin, empresa } = semearCadastro(unitOfWork);
    jest.spyOn(unitOfWork.empresas, 'transicionarStatus').mockResolvedValueOnce(false);

    await expect(aprovar(empresa.id, admin.id)).rejects.toBeInstanceOf(
      DecisaoConcorrenteError,
    );
    expect(unitOfWork.decisoes.decisoes).toHaveLength(0);
  });
});
