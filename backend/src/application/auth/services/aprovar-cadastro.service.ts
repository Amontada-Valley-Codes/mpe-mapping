import { AuditAction, AuditResource } from '../../../domain/audit/audit-event';
import { sanitizarAuditPayload } from '../../../domain/audit/audit-sanitizer';
import { validarAuditEvent } from '../../../domain/audit/audit-rules';

import { StatusCadastro, StatusUsuario, TipoDocumento } from '../../../domain/enums';

import type { EmpresaEntity } from '../../../domain/entities/empresa.entity';
import type { UnitOfWork } from '../../../domain/repositories/unit-of-work';
import type { GeocodingProvider } from '../../../domain/empresas/geocoding.provider';

export type AprovarCadastroInput = {
  empresaId: string;
  adminId: string;
  requestId: string;
};

export class AprovarCadastroService {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly geocodingProvider: GeocodingProvider,
  ) { }

  async executar(input: AprovarCadastroInput): Promise<EmpresaEntity> {
    return this.unitOfWork.executar(async (repositorios) => {
      const empresaAnterior = await repositorios.empresas.buscarPorId(
        input.empresaId,
      );

      if (!empresaAnterior) {
        throw new Error('Empresa não encontrada.');
      }
      const statusAnterior = empresaAnterior.statusCadastro;

      const tiposObrigatorios = [
        TipoDocumento.CARTAO_CNPJ,
        TipoDocumento.CONTRATO_SOCIAL,
        TipoDocumento.COMPROVANTE_ENDERECO,
        TipoDocumento.DOCUMENTO_SOCIO,
      ];

      for (const tipo of tiposObrigatorios) {
        const documento = await repositorios.documentos.buscarAtualPorTipo(
          input.empresaId,
          tipo,
        );

        if (!documento) {
          throw new Error(
            `Documento obrigatório não encontrado: ${tipo}.`,
          );
        }
      }

      const localizacao = await this.geocodingProvider.geocode({
        cep: empresaAnterior.cep ?? undefined,
        logradouro: empresaAnterior.logradouro ?? undefined,
        numero: empresaAnterior.numero ?? undefined,
        bairro: empresaAnterior.bairro ?? undefined,
        municipio: empresaAnterior.municipio ?? undefined,
        uf: empresaAnterior.uf ?? undefined,
      });

      await repositorios.empresas.atualizarLocalizacao(
        input.empresaId,
        localizacao.latitude,
        localizacao.longitude,
      );

      await repositorios.usuarios.atualizarStatus(
        empresaAnterior.usuarioId,
        StatusUsuario.ATIVO,
      );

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
