import { Logger } from '@nestjs/common';

import { AuditAction, AuditResource } from '../../../domain/audit/audit-event';
import { StatusUsuario } from '../../../domain/enums';
import type { UnitOfWork } from '../../../domain/repositories/unit-of-work';
import type { EmailSender } from '../../alertas/ports/email-sender';
import { TokenRedefinicaoSenhaInvalidoError } from '../errors/token-redefinicao-senha-invalido.error';
import type { AssinadorDeRedefinicaoSenha } from '../ports/assinador-de-redefinicao-senha';
import type { PasswordHasher } from '../ports/password-hasher';
import { montarEmailRedefinicaoSenha } from '../templates/email-redefinicao-senha';
import { AuditService } from './audit.service';

export const VALIDADE_LINK_SENHA_MS = 60 * 60 * 1000;

const SEM_ACESSO = new Set([StatusUsuario.INATIVO, StatusUsuario.BLOQUEADO]);

export type RedefinirSenhaInput = {
  token: string;
  senha: string;
  requestId: string;
};

export class RedefinicaoSenhaService {
  private readonly logger = new Logger(RedefinicaoSenhaService.name);

  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly passwordHasher: PasswordHasher,
    private readonly assinador: AssinadorDeRedefinicaoSenha,
    private readonly emailSender: EmailSender,
    private readonly urlDoSite: string,
    private readonly agora: () => Date = () => new Date(),
  ) {}

  /**
   * Responde igual exista ou não a conta, e não espera o envio: nem a resposta
   * nem o tempo dela dizem se o e-mail está cadastrado.
   */
  async solicitar(email: string): Promise<void> {
    const para = email.trim();

    const usuario = await this.unitOfWork.executar((repositorios) =>
      repositorios.usuarios.buscarParaAutenticacao(para.toLowerCase()),
    );

    if (!usuario || SEM_ACESSO.has(usuario.status)) {
      return;
    }

    const expiraEm = new Date(this.agora().getTime() + VALIDADE_LINK_SENHA_MS);
    const token = this.assinador.gerar(usuario.id, usuario.senhaHash, expiraEm);
    const link = `${this.urlDoSite}/redefinir-senha?token=${encodeURIComponent(token)}`;

    void this.emailSender
      .enviar({ para, ...montarEmailRedefinicaoSenha(link) })
      .catch((erro: unknown) =>
        this.logger.warn(`Link de troca de senha não enviado: ${String(erro)}`),
      );
  }

  async redefinir(input: RedefinirSenhaInput): Promise<void> {
    const usuarioId = this.assinador.usuarioDo(input.token);

    const usuario = usuarioId
      ? await this.unitOfWork.executar((repositorios) =>
          repositorios.usuarios.buscarParaAutenticacaoPorId(usuarioId),
        )
      : null;

    if (
      !usuario ||
      SEM_ACESSO.has(usuario.status) ||
      !this.assinador.confere(input.token, usuario.senhaHash, this.agora())
    ) {
      throw new TokenRedefinicaoSenhaInvalidoError();
    }

    const novaSenhaHash = await this.passwordHasher.hash(input.senha);

    await this.unitOfWork.executar(async (repositorios) => {
      // O mesmo link enviado duas vezes ao mesmo tempo: só o primeiro troca a senha.
      const trocou = await repositorios.usuarios.trocarSenha(
        usuario.id,
        usuario.senhaHash,
        novaSenhaHash,
      );

      if (!trocou) {
        throw new TokenRedefinicaoSenhaInvalidoError();
      }

      // Quem troca a senha pode estar tirando alguém da conta: encerra todas as sessões.
      await repositorios.sessoes.revogarTodasDoUsuario(usuario.id);

      await new AuditService(repositorios.auditorias).registrar({
        autorId: usuario.id,
        acao: AuditAction.SENHA_REDEFINIDA,
        recurso: AuditResource.USUARIO,
        recursoId: usuario.id,
        requestId: input.requestId,
      });
    });
  }
}
