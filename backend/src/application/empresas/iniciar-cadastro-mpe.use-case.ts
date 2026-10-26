import { createHash } from 'node:crypto';

import { AuditAction, AuditResource } from '../../domain/audit/audit-event';
import type { DadosCnpj } from '../../domain/empresas/dados-cnpj';
import { Perfil, StatusCadastro, StatusUsuario } from '../../domain/enums';
import { RegistroDuplicadoError } from '../../domain/errors/persistence.errors';
import type { UnitOfWork } from '../../domain/repositories/unit-of-work';
import type { PasswordHasher } from '../auth/ports/password-hasher';
import { AuditService } from '../auth/services/audit.service';
import { CnpjAlreadyRegisteredError } from './errors/cnpj-already-registered.error';
import { EmailAlreadyRegisteredError } from './errors/email-already-registered.error';
import type { RegisterCompanyUseCase } from './register-empresa.use-case';

export const PROVEDOR_CONSULTA_CNPJ = 'OPENCNPJ';

export const PROXIMA_ETAPA_CONFIRMAR_DADOS = 'CONFIRMAR_DADOS';

export type IniciarCadastroMpeInput = {
  responsavelNome: string;
  email: string;
  senha: string;
  cnpj: string;
  requestId: string;
};

export type IniciarCadastroMpeOutput = {
  empresaId: string;
  statusCadastro: StatusCadastro;
  proximaEtapa: typeof PROXIMA_ETAPA_CONFIRMAR_DADOS;
};

export class IniciarCadastroMpeUseCase {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly consultarCnpj: RegisterCompanyUseCase,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async execute(
    input: IniciarCadastroMpeInput,
  ): Promise<IniciarCadastroMpeOutput> {
    const email = input.email.trim();
    const emailNormalizado = email.toLowerCase();

    // 1. E-mail duplicado (consulta barata, antes de chamar a API externa).
    await this.garantirEmailLivre(emailNormalizado);

    // 2. Valida o CNPJ, verifica duplicidade e consulta a OpenCNPJ.
    //    Se algo falhar aqui, nada foi gravado.
    const dados = await this.consultarCnpj.execute(input.cnpj);

    // 3. Hash da senha (a senha em texto nunca chega ao banco).
    const senhaHash = await this.passwordHasher.hash(input.senha);

    // 4. Tudo ou nada: usuário, empresa, consulta e auditoria.
    try {
      return await this.unitOfWork.executar(async (repositorios) => {
        const usuario = await repositorios.usuarios.criar({
          nome: input.responsavelNome.trim(),
          email,
          emailNormalizado,
          senhaHash,
          perfil: Perfil.MPE,
          status: StatusUsuario.PENDENTE,
        });

        const empresa = await repositorios.empresas.criar({
          usuarioId: usuario.id,
          cnpj: dados.cnpj,
          statusCadastro: StatusCadastro.RASCUNHO,
          razaoSocial: dados.razaoSocial.slice(0, 255),
          nomeFantasia: limitar(dados.nomeFantasia, 255),
          situacaoCadastral: limitar(dados.situacaoCadastral, 80),
          cep: dados.endereco?.cep,
          logradouro: limitar(dados.endereco?.logradouro, 255),
          numero: limitar(dados.endereco?.numero, 30),
          bairro: limitar(dados.endereco?.bairro, 120),
          municipio: limitar(dados.endereco?.municipio, 120),
          uf: dados.endereco?.uf,
        });

        const snapshot = criarSnapshot(dados);

        await repositorios.consultasCnpj.registrar({
          empresaId: empresa.id,
          provedor: PROVEDOR_CONSULTA_CNPJ,
          dadosNormalizados: snapshot,
          respostaHash: hashDoSnapshot(snapshot),
          sucesso: true,
          consultadoEm: dados.consultadoEm,
        });

        await new AuditService(repositorios.auditorias).registrar({
          autorId: usuario.id,
          acao: AuditAction.CADASTRO_MPE_INICIADO,
          recurso: AuditResource.EMPRESA,
          recursoId: empresa.id,
          requestId: input.requestId,
          depois: {
            statusCadastro: StatusCadastro.RASCUNHO,
            perfil: Perfil.MPE,
            statusUsuario: StatusUsuario.PENDENTE,
          },
          metadados: {
            provedor: PROVEDOR_CONSULTA_CNPJ,
            consultadoEm: dados.consultadoEm.toISOString(),
          },
        });

        return {
          empresaId: empresa.id,
          statusCadastro: StatusCadastro.RASCUNHO,
          proximaEtapa: PROXIMA_ETAPA_CONFIRMAR_DADOS,
        };
      });
    } catch (error: unknown) {
      if (error instanceof RegistroDuplicadoError) {
        // Corrida entre duas requisições: a constraint única do banco
        // barrou a segunda. Descobrimos qual campo conflitou.
        await this.traduzirConflito(emailNormalizado, dados.cnpj);
      }

      throw error;
    }
  }

  private async garantirEmailLivre(emailNormalizado: string): Promise<void> {
    const existente = await this.unitOfWork.executar((repositorios) =>
      repositorios.usuarios.buscarPorEmailNormalizado(emailNormalizado),
    );

    if (existente) {
      throw new EmailAlreadyRegisteredError();
    }
  }

  private async traduzirConflito(
    emailNormalizado: string,
    cnpj: string,
  ): Promise<void> {
    await this.garantirEmailLivre(emailNormalizado);

    const empresa = await this.unitOfWork.executar((repositorios) =>
      repositorios.empresas.buscarPorCnpj(cnpj),
    );

    if (empresa) {
      throw new CnpjAlreadyRegisteredError();
    }
  }
}

/** Corta textos externos para caberem nas colunas do banco. */
function limitar(valor: string | undefined, max: number): string | undefined {
  return valor === undefined ? undefined : valor.slice(0, max);
}

/** Snapshot da consulta: o contrato interno, sem a resposta bruta da API. */
function criarSnapshot(dados: DadosCnpj) {
  return {
    ...dados,
    consultadoEm: dados.consultadoEm.toISOString(),
  };
}

function hashDoSnapshot(snapshot: object): string {
  return createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
}
