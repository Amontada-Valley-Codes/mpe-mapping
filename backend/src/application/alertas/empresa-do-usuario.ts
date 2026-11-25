import type { EmpresaEntity } from '../../domain/entities/empresa.entity';
import { EstadoAcesso, StatusCadastro } from '../../domain/enums';
import type { UnitOfWork } from '../../domain/repositories/unit-of-work';
import { CadastroNaoEncontradoError } from '../empresas/errors/cadastro-nao-encontrado.error';
import { AcessoNaoLiberadoError } from './errors/acesso-nao-liberado.error';
import { AssinaturaNecessariaError } from './errors/assinatura-necessaria.error';

/** Diz se a pessoa tem o plano Empresa ativo (o webhook do Stripe mantém isso). */
export type PlanoEmpresaAtivo = (usuarioId: string) => Promise<boolean>;

/** Recurso pago do plano Empresa: sem assinatura ativa, 402. */
export async function garantirPlanoEmpresa(
  planoAtivo: PlanoEmpresaAtivo,
  usuarioId: string,
): Promise<void> {
  if (!(await planoAtivo(usuarioId))) {
    throw new AssinaturaNecessariaError();
  }
}

/** A empresa é sempre a vinculada ao usuário da sessão, nunca uma informada pelo cliente. */
export async function buscarEmpresaDoUsuario(
  unitOfWork: UnitOfWork,
  usuarioId: string,
): Promise<EmpresaEntity> {
  const empresa = await unitOfWork.executar((repositorios) =>
    repositorios.empresas.buscarPorUsuarioId(usuarioId),
  );

  if (!empresa) {
    throw new CadastroNaoEncontradoError();
  }

  return empresa;
}

/** Mesmo critério do job de alertas: cadastro aprovado e acesso liberado. */
export function garantirAcessoLiberado(empresa: EmpresaEntity): void {
  if (
    empresa.statusCadastro !== StatusCadastro.APROVADO ||
    empresa.estadoAcesso !== EstadoAcesso.LIBERADO ||
    empresa.inativadoEm !== null
  ) {
    throw new AcessoNaoLiberadoError();
  }
}
