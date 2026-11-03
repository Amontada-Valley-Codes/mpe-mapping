import { Inject, Injectable, Logger } from '@nestjs/common';

import { AuditAction } from '../../../domain/audit/audit-event';
import type { GeocodingProvider } from '../../../domain/empresas/geocoding.provider';
import { listarPendenciasDocumentos } from '../../../domain/empresas/documentos-obrigatorios';
import type { EmpresaEntity } from '../../../domain/entities/empresa.entity';
import {
  StatusCadastro,
  StatusUsuario,
  TipoDecisaoCadastro,
} from '../../../domain/enums';
import type { UnitOfWork } from '../../../domain/repositories/unit-of-work';
import { GEOCODING_PROVIDER, UNIT_OF_WORK } from '../auth.tokens';
import {
  CadastroNaoEncontradoAdminError,
  DocumentosObrigatoriosPendentesError,
  TransicaoCadastroInvalidaError,
} from '../errors/cadastro-admin.errors';
import { NotificacoesCadastroService } from './notificacoes-cadastro.service';
import { registrarDecisaoCadastro } from './registrar-decisao-cadastro';

export type AprovarCadastroInput = {
  empresaId: string;
  adminId: string;
  requestId: string;
};

export type AprovarCadastroResultado = {
  empresaId: string;
  statusCadastro: StatusCadastro;
  /** Nulo quando o cadastro já estava aprovado (nada novo foi gravado). */
  decisaoId: string | null;
  jaAprovado: boolean;
  /** PENDENTE: a geocodificação falhou e será refeita; a aprovação continua válida. */
  geolocalizacao: 'ATUALIZADA' | 'PENDENTE';
};

@Injectable()
export class AprovarCadastroService {
  private readonly logger = new Logger(AprovarCadastroService.name);

  constructor(
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(GEOCODING_PROVIDER)
    private readonly geocodingProvider: GeocodingProvider,
    private readonly notificacoes: NotificacoesCadastroService,
  ) {}

  async executar(
    input: AprovarCadastroInput,
  ): Promise<AprovarCadastroResultado> {
    // 1) Só dados internos dentro da transação: nenhuma chamada externa aqui.
    const { empresa, decisaoId, jaAprovado } = await this.unitOfWork.executar(
      async (repos) => {
        const atual = await repos.empresas.buscarPorId(input.empresaId);

        if (!atual) {
          throw new CadastroNaoEncontradoAdminError();
        }

        // Repetir a aprovação não gera nova decisão, auditoria nem e-mail.
        if (atual.statusCadastro === StatusCadastro.APROVADO) {
          return { empresa: atual, decisaoId: null, jaAprovado: true };
        }

        // Aprovar é decidir sobre um cadastro em análise. Reativar um cadastro
        // bloqueado é outra decisão (exige motivo) e não passa por aqui.
        if (atual.statusCadastro !== StatusCadastro.EM_ANALISE) {
          throw new TransicaoCadastroInvalidaError(atual.statusCadastro);
        }

        const documentos = await repos.documentos.listarPorEmpresa(atual.id);
        const pendencias = listarPendenciasDocumentos(
          documentos.filter((documento) => documento.atual),
        );

        if (pendencias.length > 0) {
          throw new DocumentosObrigatoriosPendentesError(pendencias);
        }

        const decisao = await registrarDecisaoCadastro(repos, {
          empresa: atual,
          para: StatusCadastro.APROVADO,
          tipo: TipoDecisaoCadastro.APROVAR,
          acaoAuditoria: AuditAction.CADASTRO_MPE_APROVADO,
          adminId: input.adminId,
          requestId: input.requestId,
        });

        const usuario = await repos.usuarios.buscarPorId(atual.usuarioId);

        if (usuario && usuario.status !== StatusUsuario.ATIVO) {
          await repos.usuarios.atualizarStatus(usuario.id, StatusUsuario.ATIVO);
        }

        const aprovada = await repos.empresas.buscarPorId(atual.id);

        return {
          empresa: aprovada ?? atual,
          decisaoId: decisao.id,
          jaAprovado: false,
        };
      },
    );

    // 2) Depois do commit: serviços externos nunca revertem a aprovação.
    const geolocalizacao = await this.geocodificar(empresa);

    if (!jaAprovado) {
      await this.notificacoes.tentarEnviarSemFalhar();
    }

    return {
      empresaId: empresa.id,
      statusCadastro: StatusCadastro.APROVADO,
      decisaoId,
      jaAprovado,
      geolocalizacao,
    };
  }

  private async geocodificar(
    empresa: EmpresaEntity,
  ): Promise<'ATUALIZADA' | 'PENDENTE'> {
    if (empresa.latitude !== null && empresa.longitude !== null) {
      return 'ATUALIZADA';
    }

    try {
      const localizacao = await this.geocodingProvider.geocode({
        cep: empresa.cep ?? undefined,
        logradouro: empresa.logradouro ?? undefined,
        numero: empresa.numero ?? undefined,
        bairro: empresa.bairro ?? undefined,
        municipio: empresa.municipio ?? undefined,
        uf: empresa.uf ?? undefined,
      });

      await this.unitOfWork.executar((repos) =>
        repos.empresas.atualizarLocalizacao(
          empresa.id,
          localizacao.latitude,
          localizacao.longitude,
        ),
      );

      return 'ATUALIZADA';
    } catch (erro) {
      // Sem endereço nem chave no log: só o tipo do erro.
      this.logger.warn(
        JSON.stringify({
          evento: 'geocodificacao_pendente',
          empresaId: empresa.id,
          motivo: erro instanceof Error ? erro.name : 'desconhecido',
        }),
      );

      return 'PENDENTE';
    }
  }
}
