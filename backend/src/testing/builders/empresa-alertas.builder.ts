import type { EmpresaEntity } from '../../domain/entities/empresa.entity';
import { EstadoAcesso, StatusCadastro } from '../../domain/enums';
import type { FakeUnitOfWork } from '../fakes/fake-unit-of-work';

type OpcoesEmpresa = {
  usuarioId?: string;
  statusCadastro?: StatusCadastro;
  estadoAcesso?: EstadoAcesso;
  codigoMunicipio?: string | null;
};

let sequencia = 0;

/** Empresa aprovada e liberada, com município, por padrão. Sobrescreva só o que importa. */
export async function criarEmpresaParaAlertas(
  unitOfWork: FakeUnitOfWork,
  opcoes: OpcoesEmpresa = {},
): Promise<EmpresaEntity> {
  sequencia += 1;

  const empresa = await unitOfWork.empresas.criar({
    usuarioId: opcoes.usuarioId ?? `usuario-${sequencia}`,
    cnpj: String(sequencia).padStart(14, '1'),
    razaoSocial: 'Empresa Teste LTDA',
    statusCadastro: opcoes.statusCadastro ?? StatusCadastro.APROVADO,
    codigoMunicipio:
      opcoes.codigoMunicipio === undefined ? '2300754' : opcoes.codigoMunicipio,
  });

  return unitOfWork.empresas.atualizarEstadoAcesso(
    empresa.id,
    opcoes.estadoAcesso ?? EstadoAcesso.LIBERADO,
  );
}
