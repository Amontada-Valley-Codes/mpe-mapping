import { CadastroNaoEncontradoError } from './errors/cadastro-nao-encontrado.error';
import { TIPOS_DOCUMENTO_OBRIGATORIOS } from '../../domain/empresas/documentos-obrigatorios';
import { montarHistoricoCorrecoes } from '../../domain/empresas/historico-correcoes';
import {
  StatusCadastro,
  StatusDocumento,
  TipoDecisaoCadastro,
  type TipoDocumento,
} from '../../domain/enums';
import type { UnitOfWork } from '../../domain/repositories/unit-of-work';

/** Situação do documento na linguagem do MPE; estados internos não aparecem. */
export type SituacaoDocumentoMpe =
  | 'NAO_ENVIADO'
  | 'EM_PROCESSAMENTO'
  | 'LIDO'
  | 'ILEGIVEL'
  | 'REJEITADO';

export type StatusCadastroMpe = {
  statusCadastro: StatusCadastro;
  /** O que a consulta do CNPJ trouxe, para o MPE conferir antes de confirmar. */
  empresa: {
    cnpj: string;
    razaoSocial: string | null;
    nomeFantasia: string | null;
    situacaoCadastral: string | null;
    municipio: string | null;
    uf: string | null;
  };
  documentos: {
    tipo: TipoDocumento;
    situacao: SituacaoDocumentoMpe;
    versao: number | null;
    enviadoEm: Date | null;
  }[];
  correcoesPendentes: {
    tipoDocumento: TipoDocumento | null;
    motivo: string | null;
    solicitadaEm: Date;
  }[];
  /** Preenchido só quando o cadastro foi rejeitado. */
  motivoRejeicao: string | null;
};

function situacaoParaMpe(status: StatusDocumento): SituacaoDocumentoMpe {
  switch (status) {
    case StatusDocumento.LIDO:
      return 'LIDO';
    case StatusDocumento.ILEGIVEL:
    case StatusDocumento.FALHOU:
      return 'ILEGIVEL';
    case StatusDocumento.REJEITADO:
      return 'REJEITADO';
    default:
      return 'EM_PROCESSAMENTO';
  }
}

/** O MPE vê apenas o próprio cadastro: a empresa vem do usuário autenticado. */
export class ConsultarStatusCadastroMpeUseCase {
  constructor(private readonly unitOfWork: UnitOfWork) {}

  async execute(input: { usuarioId: string }): Promise<StatusCadastroMpe> {
    return this.unitOfWork.executar(async (repos) => {
      const empresa = await repos.empresas.buscarPorUsuarioId(input.usuarioId);

      if (!empresa) {
        throw new CadastroNaoEncontradoError();
      }

      const [todos, decisoes] = await Promise.all([
        repos.documentos.listarPorEmpresa(empresa.id),
        repos.decisoes.listarPorEmpresa(empresa.id),
      ]);

      const atuais = todos.filter((documento) => documento.atual);

      const ultimaRejeicao = decisoes.find(
        (decisao) => decisao.tipo === TipoDecisaoCadastro.REJEITAR,
      );

      return {
        statusCadastro: empresa.statusCadastro,
        empresa: {
          cnpj: empresa.cnpj,
          razaoSocial: empresa.razaoSocial,
          nomeFantasia: empresa.nomeFantasia,
          situacaoCadastral: empresa.situacaoCadastral,
          municipio: empresa.municipio,
          uf: empresa.uf,
        },
        documentos: TIPOS_DOCUMENTO_OBRIGATORIOS.map((tipo) => {
          const atual = atuais.find((documento) => documento.tipo === tipo);

          return {
            tipo,
            situacao: atual ? situacaoParaMpe(atual.status) : 'NAO_ENVIADO',
            versao: atual?.versao ?? null,
            enviadoEm: atual?.criadoEm ?? null,
          };
        }),
        correcoesPendentes: montarHistoricoCorrecoes(decisoes, todos)
          .filter((correcao) => correcao.estado === 'ABERTA')
          .map(({ tipoDocumento, motivo, solicitadaEm }) => ({
            tipoDocumento,
            motivo,
            solicitadaEm,
          })),
        motivoRejeicao:
          empresa.statusCadastro === StatusCadastro.REJEITADO
            ? (ultimaRejeicao?.motivo ?? null)
            : null,
      };
    });
  }
}
