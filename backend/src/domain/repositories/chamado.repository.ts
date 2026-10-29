export const CHAMADO_REPOSITORY = Symbol('CHAMADO_REPOSITORY');

export type StatusChamado = 'ABERTO' | 'EM_ANDAMENTO' | 'RESOLVIDO';

export type MensagemChamado = {
  id: string;
  autorId: string;
  daEquipe: boolean;
  texto: string;
  criadoEm: Date;
};

export type ResumoChamado = {
  id: string;
  usuarioId: string;
  usuarioNome: string;
  usuarioEmail: string;
  assunto: string;
  status: StatusChamado;
  criadoEm: Date;
  atualizadoEm: Date;
};

export type Chamado = ResumoChamado & { mensagens: MensagemChamado[] };

export interface ChamadoRepository {
  criar(input: {
    usuarioId: string;
    assunto: string;
    texto: string;
  }): Promise<Chamado>;

  buscar(id: string): Promise<Chamado | null>;

  listarDoUsuario(usuarioId: string): Promise<ResumoChamado[]>;

  listar(status?: StatusChamado): Promise<ResumoChamado[]>;

  adicionarMensagem(input: {
    chamadoId: string;
    autorId: string;
    daEquipe: boolean;
    texto: string;
    novoStatus?: StatusChamado;
  }): Promise<Chamado>;

  atualizarStatus(id: string, status: StatusChamado): Promise<Chamado>;
}
