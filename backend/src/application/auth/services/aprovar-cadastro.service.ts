import { AuditAction, AuditResource } from '../../../domain/audit/audit-event';
import { sanitizarAuditPayload } from '../../../domain/audit/audit-sanitizer';
import { validarAuditEvent } from '../../../domain/audit/audit-rules';

import { StatusCadastro } from '../../../domain/enums';

import type { EmpresaEntity } from '../../../domain/entities/empresa.entity';
import type { UnitOfWork } from '../../../domain/repositories/unit-of-work';

export type AprovarCadastroInput = {
  empresaId: string;
  adminId: string;
  requestId: string;
};

export class AprovarCadastroService {
  constructor(private readonly unitOfWork: UnitOfWork) {}

  async executar(input: AprovarCadastroInput): Promise<EmpresaEntity> {
    return this.unitOfWork.executar(async (repositorios) => {
      const empresaAnterior = await repositorios.empresas.buscarPorId(
        input.empresaId,
      );

      if (!empresaAnterior) {
        throw new Error('Empresa não encontrada.');
      }
      const statusAnterior = empresaAnterior.statusCadastro;

      const empresaAtualizada = await repositorios.empresas.atualizarStatus(
        input.empresaId,
        StatusCadastro.APROVADO,
      );

      const evento = {
        autorId: input.adminId,

        acao: AuditAction.CADASTRO_MPE_APROVADO,

        recurso: AuditResource.EMPRESA,

        recursoId: input.empresaId,

        requestId: input.requestId,

        antes: {
          statusCadastro: statusAnterior,
        },

        depois: {
          statusCadastro: empresaAtualizada.statusCadastro,
        },
      };

      validarAuditEvent(evento);

      await repositorios.auditorias.registrar({
        autorId: evento.autorId,

        acao: evento.acao,

        entidade: evento.recurso,

        entidadeId: evento.recursoId,

        requestId: evento.requestId,

        motivo: null,

        dadosAntes: sanitizarAuditPayload(evento.antes),

        dadosDepois: sanitizarAuditPayload(evento.depois),

        metadados: null,
      });

      return empresaAtualizada;
    });
  }
}
