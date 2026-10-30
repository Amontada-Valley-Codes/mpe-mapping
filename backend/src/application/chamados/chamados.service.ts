import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  CHAMADO_REPOSITORY,
  type ChamadoRepository,
  type StatusChamado,
} from '../../domain/repositories/chamado.repository';
import { Perfil } from '../../domain/enums';

type Autor = { id: string; perfil: string };

const ADMIN: string = Perfil.ADMIN;

@Injectable()
export class ChamadosService {
  constructor(
    @Inject(CHAMADO_REPOSITORY)
    private readonly repositorio: ChamadoRepository,
  ) {}

  abrir(usuarioId: string, assunto: string, texto: string) {
    return this.repositorio.criar({
      usuarioId,
      assunto: assunto.trim(),
      texto: texto.trim(),
    });
  }

  listarMeus(usuarioId: string) {
    return this.repositorio.listarDoUsuario(usuarioId);
  }

  listarTodos(status?: StatusChamado) {
    return this.repositorio.listar(status);
  }

  /** Quem não é dono nem admin recebe 404, para não revelar que o chamado existe. */
  async detalhar(id: string, autor: Autor) {
    const chamado = await this.repositorio.buscar(id);
    if (!chamado || (chamado.usuarioId !== autor.id && autor.perfil !== ADMIN))
      throw new NotFoundException('Chamado não encontrado.');
    return chamado;
  }

  /**
   * Resposta da equipe põe o chamado em andamento; nova mensagem de quem abriu
   * reabre um chamado resolvido.
   */
  async responder(id: string, autor: Autor, texto: string) {
    const chamado = await this.detalhar(id, autor);
    const daEquipe = autor.perfil === ADMIN;
    const novoStatus: StatusChamado | undefined =
      daEquipe && chamado.status === 'ABERTO'
        ? 'EM_ANDAMENTO'
        : !daEquipe && chamado.status === 'RESOLVIDO'
          ? 'ABERTO'
          : undefined;
    return this.repositorio.adicionarMensagem({
      chamadoId: id,
      autorId: autor.id,
      daEquipe,
      texto: texto.trim(),
      novoStatus,
    });
  }

  async mudarStatus(id: string, status: StatusChamado) {
    if (!(await this.repositorio.buscar(id)))
      throw new NotFoundException('Chamado não encontrado.');
    return this.repositorio.atualizarStatus(id, status);
  }
}
