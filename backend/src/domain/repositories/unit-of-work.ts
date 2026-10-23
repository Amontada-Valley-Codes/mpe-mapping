import type { AuditoriaRepository } from "./auditoria.repository";
import type { DocumentoRepository } from "./documento.repository";
import type { EmpresaRepository } from "./empresa.repository";
import type { SessaoRepository } from "./sessao.repository";
import type { UsuarioRepository } from "./usuario.repository";
import type { ConsultaCnpjRepository } from './consulta-cnpj.repository';

export type RepositoriosTransacionais = {
  usuarios: UsuarioRepository;
  empresas: EmpresaRepository;
  documentos: DocumentoRepository;
  auditorias: AuditoriaRepository;
  sessoes: SessaoRepository;
  consultasCnpj: ConsultaCnpjRepository;
};

export interface UnitOfWork {
  executar<T>(
    operacao: (
      repositorios: RepositoriosTransacionais,
    ) => Promise<T>,
  ): Promise<T>;
}