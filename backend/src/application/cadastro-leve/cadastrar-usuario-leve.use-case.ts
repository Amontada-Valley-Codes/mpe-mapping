import { AuditAction, AuditResource } from '../../domain/audit/audit-event';
import { VERSAO_TERMO_COMUNICACOES } from '../../domain/consentimento/versao-termo';
import {
  Perfil,
  StatusUsuario,
  TipoConsentimento,
} from '../../domain/enums';
import { RegistroDuplicadoError } from '../../domain/errors/persistence.errors';
import type { UnitOfWork } from '../../domain/repositories/unit-of-work';
import type { PasswordHasher } from '../auth/ports/password-hasher';
import type { RefreshTokenGenerator } from '../auth/ports/refresh-token-generator';
import { AuditService } from '../auth/services/audit.service';
import { EmailAlreadyRegisteredError } from '../empresas/errors/email-already-registered.error';
import { TOKEN_CONFIRMACAO_EMAIL_EXPIRATION_MS } from './constantes';
import { hashDoToken } from './hash-do-token';
import type { EnviadorDeEmail } from './ports/enviador-de-email';

export const PROXIMA_ETAPA_CONFIRMAR_EMAIL = 'CONFIRMAR_EMAIL';

export type CadastrarUsuarioLeveInput = {
  nome: string;
  email: string;
  senha: string;
  codigoMunicipio: string;
  interesse: string;
  aceitaNewsletter: boolean;
  aceitaAlertas: boolean;
  requestId: string;
};

export type CadastrarUsuarioLeveOutput = {
  usuarioId: string;
  proximaEtapa: typeof PROXIMA_ETAPA_CONFIRMAR_EMAIL;
};

export class CadastrarUsuarioLeveUseCase {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokenGenerator: RefreshTokenGenerator,
    private readonly enviadorDeEmail: EnviadorDeEmail,
  ) {}

  async execute(
    input: CadastrarUsuarioLeveInput,
  ): Promise<CadastrarUsuarioLeveOutput> {
    const email = input.email.trim();
    const emailNormalizado = email.toLowerCase();
    const nome = input.nome.trim();

    await this.garantirEmailLivre(emailNormalizado);

    const senhaHash = await this.passwordHasher.hash(input.senha);

    const tiposAceitos: TipoConsentimento[] = [];

    if (input.aceitaNewsletter) {
      tiposAceitos.push(TipoConsentimento.NEWSLETTER);
    }

    if (input.aceitaAlertas) {
      tiposAceitos.push(TipoConsentimento.ALERTAS);
    }

    const token = this.tokenGenerator.gerar();

    let usuarioId: string;

    try {
      usuarioId = await this.unitOfWork.executar(async (repositorios) => {
        const usuario = await repositorios.usuarios.criar({
          nome,
          email,
          emailNormalizado,
          senhaHash,
          perfil: Perfil.CADASTRADO,
          status: StatusUsuario.PENDENTE,
          codigoMunicipio: input.codigoMunicipio,
          interesse: input.interesse,
        });

        for (const tipo of tiposAceitos) {
          await repositorios.consentimentos.registrar({
            usuarioId: usuario.id,
            tipo,
            versaoTermo: VERSAO_TERMO_COMUNICACOES,
          });
        }

        await repositorios.tokensConfirmacaoEmail.criar({
          usuarioId: usuario.id,
          tokenHash: hashDoToken(token),
          expiraEm: new Date(
            Date.now() + TOKEN_CONFIRMACAO_EMAIL_EXPIRATION_MS,
          ),
        });

        await new AuditService(repositorios.auditorias).registrar({
          autorId: usuario.id,
          acao: AuditAction.CADASTRO_LEVE_CRIADO,
          recurso: AuditResource.USUARIO,
          recursoId: usuario.id,
          requestId: input.requestId,
          depois: {
            perfil: Perfil.CADASTRADO,
            statusUsuario: StatusUsuario.PENDENTE,
            consentimentos: tiposAceitos,
          },
          metadados: {
            versaoTermo: VERSAO_TERMO_COMUNICACOES,
          },
        });

        return usuario.id;
      });
    } catch (error) {
      if (error instanceof RegistroDuplicadoError) {
        throw new EmailAlreadyRegisteredError();
      }

      throw error;
    }

    await this.enviadorDeEmail.enviarConfirmacaoDeEmail({
      para: email,
      nome,
      token,
    });

    return {
      usuarioId,
      proximaEtapa: PROXIMA_ETAPA_CONFIRMAR_EMAIL,
    };
  }

  private async garantirEmailLivre(emailNormalizado: string): Promise<void> {
    const existente = await this.unitOfWork.executar((repositorios) =>
      repositorios.usuarios.buscarPorEmailNormalizado(emailNormalizado),
    );

    if (existente) {
      throw new EmailAlreadyRegisteredError();
    }
  }
}