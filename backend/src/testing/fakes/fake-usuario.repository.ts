import { Perfil, StatusUsuario } from '../../domain/enums';
import type { UsuarioEntity } from '../../domain/entities/usuario.entity';
import type {
  CriarUsuarioInput,
  UsuarioParaAutenticacao,
  UsuarioRepository,
} from '../../domain/repositories/usuario.repository';

export class FakeUsuarioRepository implements UsuarioRepository {
  public usuarios: UsuarioEntity[] = [];

  private readonly senhasHash = new Map<string, string>();

  async buscarPorId(id: string): Promise<UsuarioEntity | null> {
    return this.usuarios.find((usuario) => usuario.id === id) ?? null;
  }

  async buscarPorEmailNormalizado(
    emailNormalizado: string,
  ): Promise<UsuarioEntity | null> {
    return (
      this.usuarios.find(
        (usuario) => usuario.emailNormalizado === emailNormalizado,
      ) ?? null
    );
  }

  async buscarParaAutenticacao(
    emailNormalizado: string,
  ): Promise<UsuarioParaAutenticacao | null> {
    const usuario = await this.buscarPorEmailNormalizado(emailNormalizado);

    if (!usuario) {
      return null;
    }

    const senhaHash = this.senhasHash.get(usuario.id);

    if (!senhaHash) {
      return null;
    }

    return {
      id: usuario.id,
      senhaHash,
      perfil: usuario.perfil,
      status: usuario.status,
    };
  }

  async buscarParaAutenticacaoPorId(
    id: string,
  ): Promise<UsuarioParaAutenticacao | null> {
    const usuario = await this.buscarPorId(id);

    return usuario
      ? this.buscarParaAutenticacao(usuario.emailNormalizado)
      : null;
  }

  trocarSenha(
    id: string,
    senhaHashAtual: string,
    novaSenhaHash: string,
  ): Promise<boolean> {
    if (this.senhasHash.get(id) !== senhaHashAtual) {
      return Promise.resolve(false);
    }

    this.senhasHash.set(id, novaSenhaHash);

    return Promise.resolve(true);
  }

  async criar(input: CriarUsuarioInput): Promise<UsuarioEntity> {
    const agora = new Date();

    const usuario: UsuarioEntity = {
      id: crypto.randomUUID(),
      nome: input.nome,
      email: input.email,
      emailNormalizado: input.emailNormalizado,
      perfil: input.perfil,
      status: input.status,
      primeiroAcessoPendente: input.primeiroAcessoPendente ?? false,
      codigoMunicipio: input.codigoMunicipio ?? null,
      interesse: input.interesse ?? null,
      criadoEm: agora,
      atualizadoEm: agora,
      inativadoEm: null,
    };

    this.usuarios.push(usuario);

    this.senhasHash.set(usuario.id, input.senhaHash);

    return usuario;
  }

  async atualizarStatus(
    id: string,
    status: StatusUsuario,
  ): Promise<UsuarioEntity> {
    const usuario = await this.buscarPorId(id);

    if (!usuario) {
      throw new Error('Usuário não encontrado no FakeUsuarioRepository.');
    }

    usuario.status = status;
    usuario.atualizadoEm = new Date();
    usuario.inativadoEm = status === StatusUsuario.INATIVO ? new Date() : null;

    return usuario;
  }
}
