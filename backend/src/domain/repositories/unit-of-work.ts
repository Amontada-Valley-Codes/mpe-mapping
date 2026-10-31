import type { AuditoriaRepository } from "./auditoria.repository";
import type { DocumentoRepository } from "./documento.repository";
import type { EmpresaRepository } from "./empresa.repository";
import type { SessaoRepository } from "./sessao.repository";
import type { UsuarioRepository } from "./usuario.repository";
import type { ConsultaCnpjRepository } from './consulta-cnpj.repository';
import type { ConsentimentoRepository } from "./consentimento.repository";
import type { TokenConfirmacaoEmailRepository } from "./token-confirmacao-email.repository";
import type { ProcessamentoDocumentoRepository } from "./processamento-documento.repository";
import type { ConferenciaRepository } from "./conferencia.repository";


export type RepositoriosTransacionais = {
  usuarios: UsuarioRepository;
  empresas: EmpresaRepository;
  documentos: DocumentoRepository;
  auditorias: AuditoriaRepository;
  sessoes: SessaoRepository;
  consultasCnpj: ConsultaCnpjRepository;
  consentimentos: ConsentimentoRepository;
  tokensConfirmacaoEmail: TokenConfirmacaoEmailRepository;
  processamentos: ProcessamentoDocumentoRepository;
  conferencias: ConferenciaRepository;
};

export interface UnitOfWork {
  executar<T>(
    operacao: (
      repositorios: RepositoriosTransacionais,
    ) => Promise<T>,
  ): Promise<T>;
}