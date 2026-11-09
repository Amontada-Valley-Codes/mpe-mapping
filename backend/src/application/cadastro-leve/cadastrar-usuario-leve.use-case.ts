import { AuditAction, AuditResource } from '../../domain/audit/audit-event';
import { VERSAO_TERMO_COMUNICACOES } from '../../domain/consentimento/versao-termo';
import { Perfil, StatusUsuario, TipoConsentimento } from '../../domain/enums';
import { RegistroDuplicadoError } from '../../domain/errors/persistence.errors';
import type { UnitOfWork } from '../../domain/repositories/unit-of-work';
import type { PasswordHasher } from '../auth/ports/password-hasher';
import { AuditService } from '../auth/services/audit.service';
import { EmailAlreadyRegisteredError } from '../empresas/errors/email-already-registered.error';

/** A conta grátis nasce ativa: depois do cadastro, a pessoa já entra. */
export const PROXIMA_ETAPA_ENTRAR = 'ENTRAR';

export type CadastrarUsuarioLeveInput = {
  nome: string;
  email: string;
  senha: string;
  codigoMunicipio?: string;
  interesse?: string;
  aceitaAlertas?: boolean;
  requestId: string;
};

export type CadastrarUsuarioLeveOutput = {
  usuarioId: string;
  proximaEtapa: typeof PROXIMA_ETAPA_ENTRAR;
};

export class CadastrarUsuarioLeveUseCase {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly passwordHasher: PasswordHasher,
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

    if (input.aceitaAlertas) {
      tiposAceitos.push(TipoConsentimento.ALERTAS);
    }

    let usuarioId: string;

    try {
      usuarioId = await this.unitOfWork.executar(async (repositorios) => {
        const usuario = await repositorios.usuarios.criar({
          nome,
          email,
          emailNormalizado,
          senhaHash,
          perfil: Perfil.CADASTRADO,
          // Sem confirmação por e-mail: a conta já nasce ativa.
          status: StatusUsuario.ATIVO,
          codigoMunicipio: input.codigoMunicipio ?? null,
          interesse: input.interesse ?? null,
        });

        for (const tipo of tiposAceitos) {
          await repositorios.consentimentos.registrar({
            usuarioId: usuario.id,
            tipo,
            versaoTermo: VERSAO_TERMO_COMUNICACOES,
          });
        }

        await new AuditService(repositorios.auditorias).registrar({
          autorId: usuario.id,
          acao: AuditAction.CADASTRO_LEVE_CRIADO,
          recurso: AuditResource.USUARIO,
          recursoId: usuario.id,
          requestId: input.requestId,
          depois: {
            perfil: Perfil.CADASTRADO,
            statusUsuario: StatusUsuario.ATIVO,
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

    return {
      usuarioId,
      proximaEtapa: PROXIMA_ETAPA_ENTRAR,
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
