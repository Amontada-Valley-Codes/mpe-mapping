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

export class FakeUnitOfWork implements UnitOfWork {
  public readonly usuarios = new FakeUsuarioRepository();

  public readonly empresas = new FakeEmpresaRepository();

  public readonly documentos = new FakeDocumentoRepository();

  public readonly auditorias = new FakeAuditoriaRepository();

  public readonly sessoes = new FakeSessaoRepository();

  public readonly consultasCnpj = new FakeConsultaCnpjRepository();

  async executar<T>(
    operacao: (repositorios: RepositoriosTransacionais) => Promise<T>,
  ): Promise<T> {
    const empresasAntes = structuredClone(
      this.empresas.empresas,
    ) as EmpresaEntity[];

    const auditoriasAntes = structuredClone(
      this.auditorias.auditorias,
    ) as AuditoriaEntity[];

    try {
      return await operacao({
        usuarios: this.usuarios,
        empresas: this.empresas,
        documentos: this.documentos,
        auditorias: this.auditorias,
        sessoes: this.sessoes,
        consultasCnpj: this.consultasCnpj,
      });
    } catch (error) {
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

      throw error;
    }
  }
}
