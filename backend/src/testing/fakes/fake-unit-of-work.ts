import type {
  RepositoriosTransacionais,
  UnitOfWork,
} from '../../domain/repositories/unit-of-work';
import type { EmpresaEntity } from '../../domain/entities/empresa.entity';
import type { AuditoriaEntity } from '../../domain/entities/auditoria.entity';
import { FakeUsuarioRepository } from './fake-usuario.repository';
import { FakeEmpresaRepository } from './fake-empresa.repository';
import { FakeDocumentoRepository } from './fake-documento.repository';
import { FakeAuditoriaRepository } from './fake-auditoria.repository';
import { FakeSessaoRepository } from './fake-sessao.repository';
import { FakeConsultaCnpjRepository } from './fake-consulta-cnpj.repository';
import { FakeConsentimentoRepository } from './fake-consentimento.repository';
import { FakeTokenConfirmacaoEmailRepository } from './fake-token-confirmacao-email.repository';
import { FakeProcessamentoDocumentoRepository } from './fake-processamento-documento.repository';
import { FakeConferenciaRepository } from './fake-conferencia.repository';
import { FakeDecisaoCadastroRepository } from './fake-decisao-cadastro.repository';
import { FakeNotificacaoCadastroRepository } from './fake-notificacao-cadastro.repository';

export class FakeUnitOfWork implements UnitOfWork {
  public readonly usuarios = new FakeUsuarioRepository();

  public readonly empresas = new FakeEmpresaRepository();

  public readonly documentos = new FakeDocumentoRepository();

  public readonly auditorias = new FakeAuditoriaRepository();

  public readonly sessoes = new FakeSessaoRepository();

  public readonly consultasCnpj = new FakeConsultaCnpjRepository();

  public readonly consentimentos = new FakeConsentimentoRepository();

  public readonly tokensConfirmacaoEmail = new FakeTokenConfirmacaoEmailRepository();

  public readonly processamentos = new FakeProcessamentoDocumentoRepository();

  public readonly conferencias = new FakeConferenciaRepository();

  public readonly decisoes = new FakeDecisaoCadastroRepository();

  public readonly notificacoesCadastro = new FakeNotificacaoCadastroRepository();

  async executar<T>(
    operacao: (repositorios: RepositoriosTransacionais) => Promise<T>,
  ): Promise<T> {

    const documentosAntes = structuredClone(this.documentos.documentos);

    const processamentosAntes = structuredClone(
      this.processamentos.processamentos,
    );

    const analisesAntes = structuredClone(this.processamentos.analises);

    const paginasAntes = structuredClone(this.processamentos.paginas);

    const tokensAntes = structuredClone(
    this.tokensConfirmacaoEmail.tokens,
    );

    const consentimentosAntes = structuredClone(
    this.consentimentos.consentimentos,
    );

    const empresasAntes = structuredClone(
      this.empresas.empresas,
    ) as EmpresaEntity[];

    const auditoriasAntes = structuredClone(
      this.auditorias.auditorias,
    ) as AuditoriaEntity[];

    const decisoesAntes = structuredClone(this.decisoes.decisoes);

    const notificacoesAntes = structuredClone(
      this.notificacoesCadastro.notificacoes,
    );

    try {
      return await operacao({
        usuarios: this.usuarios,
        empresas: this.empresas,
        documentos: this.documentos,
        auditorias: this.auditorias,
        sessoes: this.sessoes,
        consultasCnpj: this.consultasCnpj,
        consentimentos: this.consentimentos,
        tokensConfirmacaoEmail: this.tokensConfirmacaoEmail,
        processamentos: this.processamentos,
        conferencias: this.conferencias,
        decisoes: this.decisoes,
        notificacoesCadastro: this.notificacoesCadastro,
      });
    } catch (error) {
      this.documentos.documentos.splice(
        0,
        this.documentos.documentos.length,
        ...documentosAntes,
      );

      this.processamentos.processamentos.splice(
        0,
        this.processamentos.processamentos.length,
        ...processamentosAntes,
      );
      this.processamentos.analises = analisesAntes;
      this.processamentos.paginas = paginasAntes;

      this.empresas.empresas.splice(
        0,
        this.empresas.empresas.length,
        ...empresasAntes,
      );

      this.auditorias.auditorias.splice(
        0,
        this.auditorias.auditorias.length,
        ...auditoriasAntes,
      );
      this.consentimentos.consentimentos.splice(
        0,
        this.consentimentos.consentimentos.length,
        ...consentimentosAntes,
      );
        this.tokensConfirmacaoEmail.tokens.splice(
        0,
          this.tokensConfirmacaoEmail.tokens.length,
        ...tokensAntes,
      );

      this.decisoes.decisoes.splice(
        0,
        this.decisoes.decisoes.length,
        ...decisoesAntes,
      );

      this.notificacoesCadastro.notificacoes.splice(
        0,
        this.notificacoesCadastro.notificacoes.length,
        ...notificacoesAntes,
      );

      throw error;
    }
  }
}
