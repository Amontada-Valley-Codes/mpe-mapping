import { jest } from '@jest/globals';

import { AuditAction } from '../../../domain/audit/audit-event';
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
  MotivoObrigatorioError,
  TransicaoCadastroInvalidaError,
} from '../errors/cadastro-admin.errors';
import { NotificacoesCadastroService } from './notificacoes-cadastro.service';
import { RejeitarCadastroService } from './rejeitar-cadastro.service';
import { SolicitarCorrecaoCadastroService } from './solicitar-correcao-cadastro.service';

describe('Decisões do ADMIN: solicitar correção e rejeitar', () => {
  let unitOfWork: FakeUnitOfWork;
  let email: FakeEmailSender;
  let correcao: SolicitarCorrecaoCadastroService;
  let rejeicao: RejeitarCadastroService;

  beforeEach(() => {
    unitOfWork = new FakeUnitOfWork();
    email = new FakeEmailSender();

    const notificacoes = new NotificacoesCadastroService(unitOfWork, email);

    correcao = new SolicitarCorrecaoCadastroService(unitOfWork, notificacoes);
    rejeicao = new RejeitarCadastroService(unitOfWork, notificacoes);
  });

  describe('solicitar correção', () => {
    const solicitar = (empresaId: string, adminId: string, motivo = 'Documento cortado.') =>
      correcao.executar({
        empresaId,
        adminId,
        requestId: 'req-2',
        tipoDocumento: TipoDocumento.CONTRATO_SOCIAL,
        motivo,
      });

    it('muda o estado, guarda tipo e motivo, audita e notifica o MPE', async () => {
      const { admin, empresa, usuarioMpe } = semearCadastro(unitOfWork);

      const resultado = await solicitar(empresa.id, admin.id);

      expect(resultado.statusCadastro).toBe(StatusCadastro.CORRECAO_NECESSARIA);
      expect(unitOfWork.empresas.empresas[0].statusCadastro).toBe(
        StatusCadastro.CORRECAO_NECESSARIA,
      );

      expect(unitOfWork.decisoes.decisoes).toEqual([
        expect.objectContaining({
          tipo: TipoDecisaoCadastro.SOLICITAR_CORRECAO,
          tipoDocumento: TipoDocumento.CONTRATO_SOCIAL,
          motivo: 'Documento cortado.',
          statusAnterior: StatusCadastro.EM_ANALISE,
          statusNovo: StatusCadastro.CORRECAO_NECESSARIA,
        }),
      ]);

      expect(unitOfWork.auditorias.auditorias).toEqual([
        expect.objectContaining({
          acao: AuditAction.CORRECAO_SOLICITADA,
          motivo: 'Documento cortado.',
          autorId: admin.id,
        }),
      ]);

      expect(email.enviados).toHaveLength(1);
      expect(email.enviados[0].para).toBe(usuarioMpe.email);
      expect(email.enviados[0].texto).toContain('Contrato social');
      expect(email.enviados[0].texto).toContain('Documento cortado.');
    });

    it('não revela o administrador nem identificadores internos no e-mail', async () => {
      const { admin, empresa } = semearCadastro(unitOfWork);

      await solicitar(empresa.id, admin.id);

      const conteudo = `${email.enviados[0].html}${email.enviados[0].texto}`;

      expect(conteudo).not.toContain(admin.id);
      expect(conteudo).not.toContain(empresa.id);
      expect(conteudo).not.toContain('storage');
    });

    it('escapa HTML do motivo no e-mail', async () => {
      const { admin, empresa } = semearCadastro(unitOfWork);

      await solicitar(empresa.id, admin.id, '<script>alert(1)</script>');

      expect(email.enviados[0].html).not.toContain('<script>');
      expect(email.enviados[0].html).toContain('&lt;script&gt;');
    });

    it('exige motivo', async () => {
      const { admin, empresa } = semearCadastro(unitOfWork);

      await expect(solicitar(empresa.id, admin.id, '   ')).rejects.toBeInstanceOf(
        MotivoObrigatorioError,
      );
      expect(unitOfWork.decisoes.decisoes).toHaveLength(0);
    });

    it('só vale para cadastros em análise (não duplica a decisão)', async () => {
      const { admin, empresa } = semearCadastro(unitOfWork);

      await solicitar(empresa.id, admin.id);

      await expect(solicitar(empresa.id, admin.id)).rejects.toBeInstanceOf(
        TransicaoCadastroInvalidaError,
      );
      expect(unitOfWork.decisoes.decisoes).toHaveLength(1);
      expect(email.enviados).toHaveLength(1);
    });

    it('responde que o cadastro não existe', async () => {
      await expect(solicitar('nao-existe', 'admin')).rejects.toBeInstanceOf(
        CadastroNaoEncontradoAdminError,
      );
    });

    it('desfaz a decisão se a auditoria falhar', async () => {
      const { admin, empresa } = semearCadastro(unitOfWork);
      jest
        .spyOn(unitOfWork.auditorias, 'registrar')
        .mockRejectedValueOnce(new Error('auditoria indisponível'));

      await expect(solicitar(empresa.id, admin.id)).rejects.toThrow();

      expect(unitOfWork.empresas.empresas[0].statusCadastro).toBe(StatusCadastro.EM_ANALISE);
      expect(unitOfWork.decisoes.decisoes).toHaveLength(0);
      expect(unitOfWork.notificacoesCadastro.notificacoes).toHaveLength(0);
    });
  });

  describe('rejeitar', () => {
    const rejeitar = (empresaId: string, adminId: string, motivo = 'CNPJ divergente.') =>
      rejeicao.executar({ empresaId, adminId, requestId: 'req-3', motivo });

    it('rejeita, audita com a justificativa e notifica sem apagar documentos', async () => {
      const { admin, empresa, usuarioMpe, documentos } = semearCadastro(unitOfWork);

      const resultado = await rejeitar(empresa.id, admin.id);

      expect(resultado.statusCadastro).toBe(StatusCadastro.REJEITADO);
      expect(unitOfWork.empresas.empresas[0].statusCadastro).toBe(StatusCadastro.REJEITADO);

      expect(unitOfWork.decisoes.decisoes[0]).toMatchObject({
        tipo: TipoDecisaoCadastro.REJEITAR,
        motivo: 'CNPJ divergente.',
      });
      expect(unitOfWork.auditorias.auditorias[0]).toMatchObject({
        acao: AuditAction.CADASTRO_MPE_REJEITADO,
        motivo: 'CNPJ divergente.',
        metadados: expect.objectContaining({ documentos: 'RETIDOS' }),
      });

      // Retenção: nenhum documento é removido nem marcado como substituído.
      expect(unitOfWork.documentos.documentos).toHaveLength(documentos.length);
      expect(unitOfWork.documentos.documentos.every((d) => d.atual)).toBe(true);

      // Usuário continua sem acesso ativo.
      expect(unitOfWork.usuarios.usuarios.find((u) => u.id === usuarioMpe.id)?.status).toBe(
        StatusUsuario.PENDENTE,
      );

      expect(email.enviados).toHaveLength(1);
      expect(email.enviados[0].assunto).toBe('Seu cadastro não foi aprovado');
      expect(email.enviados[0].texto).toContain('CNPJ divergente.');
    });

    it('exige justificativa', async () => {
      const { admin, empresa } = semearCadastro(unitOfWork);

      await expect(rejeitar(empresa.id, admin.id, '')).rejects.toBeInstanceOf(
        MotivoObrigatorioError,
      );
      expect(unitOfWork.empresas.empresas[0].statusCadastro).toBe(StatusCadastro.EM_ANALISE);
    });

    it.each([StatusCadastro.APROVADO, StatusCadastro.REJEITADO, StatusCadastro.PROCESSANDO])(
      'recusa rejeitar a partir de %s',
      async (statusCadastro) => {
        const { admin, empresa } = semearCadastro(unitOfWork, { statusCadastro });

        await expect(rejeitar(empresa.id, admin.id)).rejects.toBeInstanceOf(
          TransicaoCadastroInvalidaError,
        );
        expect(unitOfWork.decisoes.decisoes).toHaveLength(0);
      },
    );

    it('não perde a decisão quando o e-mail falha: a notificação fica pendente', async () => {
      const { admin, empresa } = semearCadastro(unitOfWork);
      jest.spyOn(email, 'enviar').mockRejectedValueOnce(new Error('fora do ar'));

      await expect(rejeitar(empresa.id, admin.id)).resolves.toMatchObject({
        statusCadastro: StatusCadastro.REJEITADO,
      });

      expect(unitOfWork.notificacoesCadastro.notificacoes[0]).toMatchObject({
        enviadoEm: null,
        tentativas: 1,
      });

      // A rodada seguinte (job) entrega, sem duplicar a decisão.
      const notificacoes = new NotificacoesCadastroService(unitOfWork, email);
      await expect(notificacoes.enviarPendentes()).resolves.toEqual({ enviadas: 1, falhas: 0 });
      expect(unitOfWork.decisoes.decisoes).toHaveLength(1);
    });
  });

  it('documentos em qualquer estado não impedem pedir correção ou rejeitar', async () => {
    const { admin, empresa } = semearCadastro(unitOfWork, {
      statusDocumentos: StatusDocumento.ILEGIVEL,
    });

    await expect(
      rejeicao.executar({
        empresaId: empresa.id,
        adminId: admin.id,
        requestId: 'req',
        motivo: 'Ilegível.',
      }),
    ).resolves.toMatchObject({ statusCadastro: StatusCadastro.REJEITADO });
  });
});
