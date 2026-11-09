import { describe, expect, it, jest } from '@jest/globals';
import { createHash } from 'node:crypto';

import { AuditAction } from '../../domain/audit/audit-event';
import type { DadosCnpj } from '../../domain/empresas/dados-cnpj';
import {
  EscopoSessao,
  Perfil,
  StatusCadastro,
  StatusUsuario,
} from '../../domain/enums';
import { RegistroDuplicadoError } from '../../domain/errors/persistence.errors';
import { FakeUnitOfWork } from '../../testing/fakes/fake-unit-of-work';
import type { AccessTokenService } from '../auth/ports/access-token-service';
import type { PasswordHasher } from '../auth/ports/password-hasher';
import { SESSAO_CADASTRO_EXPIRATION_MS } from '../auth/sessao-cadastro';
import { CnpjAlreadyRegisteredError } from './errors/cnpj-already-registered.error';
import { CnpjInvalidError } from './errors/cnpj-invalid.error';
import { CnpjNotFoundError } from './errors/cnpj-not-found.error';
import { EmailAlreadyRegisteredError } from './errors/email-already-registered.error';
import {
  IniciarCadastroMpeUseCase,
  PROVEDOR_CONSULTA_CNPJ,
} from './iniciar-cadastro-mpe.use-case';
import type { RegisterCompanyUseCase } from './register-empresa.use-case';

describe('IniciarCadastroMpeUseCase', () => {
  const CONSULTADO_EM = new Date('2026-01-01T12:00:00.000Z');

  const dadosCnpj: DadosCnpj = {
    cnpj: '11222333000181',
    razaoSocial: 'Empresa Teste LTDA',
    nomeFantasia: 'Empresa Teste',
    situacaoCadastral: 'Ativa',
    endereco: {
      cep: '60000000',
      logradouro: 'Rua Teste',
      numero: '100',
      bairro: 'Centro',
      municipio: 'Fortaleza',
      uf: 'CE',
    },
    socios: [{ nome: 'Maria da Silva', qualificacao: 'Sócio-Administrador' }],
    consultadoEm: CONSULTADO_EM,
  };

  const input = {
    responsavelNome: '  Maria da Silva ',
    email: '  Responsavel@Empresa.com.br ',
    senha: 'senha-forte-123',
    cnpj: '11.222.333/0001-81',
    requestId: 'request-1',
  };

  function criarCenario() {
    const unitOfWork = new FakeUnitOfWork();

    const consultarCnpj = {
      execute: jest
        .fn<(cnpj: string) => Promise<DadosCnpj>>()
        .mockResolvedValue(dadosCnpj),
    };

    const passwordHasher = {
      hash: jest
        .fn<(senha: string) => Promise<string>>()
        .mockResolvedValue('hash-da-senha'),
      verify: jest.fn(),
      needsRehash: jest.fn(),
    } as unknown as jest.Mocked<PasswordHasher>;

    const refreshTokenGenerator = {
      gerar: jest.fn<() => string>().mockReturnValue('refresh-token-cadastro'),
    };

    const accessTokenService = {
      gerar: jest
        .fn<AccessTokenService['gerar']>()
        .mockResolvedValue('access-token-cadastro'),
    };

    const useCase = new IniciarCadastroMpeUseCase(
      unitOfWork,
      consultarCnpj as unknown as RegisterCompanyUseCase,
      passwordHasher,
      refreshTokenGenerator,
      accessTokenService,
    );

    return {
      unitOfWork,
      consultarCnpj,
      passwordHasher,
      refreshTokenGenerator,
      accessTokenService,
      useCase,
    };
  }

  function nadaFoiGravado(unitOfWork: FakeUnitOfWork) {
    expect(unitOfWork.usuarios.usuarios).toHaveLength(0);
    expect(unitOfWork.empresas.empresas).toHaveLength(0);
    expect(unitOfWork.consultasCnpj.consultas).toHaveLength(0);
    expect(unitOfWork.auditorias.auditorias).toHaveLength(0);
  }

  it('deve criar usuário MPE pendente e empresa em rascunho', async () => {
    const { unitOfWork, useCase } = criarCenario();

    const resultado = await useCase.execute(input);

    const [usuario] = unitOfWork.usuarios.usuarios;
    const [empresa] = unitOfWork.empresas.empresas;

    expect(usuario).toEqual(
      expect.objectContaining({
        nome: 'Maria da Silva',
        email: 'Responsavel@Empresa.com.br',
        emailNormalizado: 'responsavel@empresa.com.br',
        perfil: Perfil.MPE,
        status: StatusUsuario.PENDENTE,
      }),
    );

    expect(empresa).toEqual(
      expect.objectContaining({
        usuarioId: usuario.id,
        cnpj: '11222333000181',
        razaoSocial: 'Empresa Teste LTDA',
        nomeFantasia: 'Empresa Teste',
        situacaoCadastral: 'Ativa',
        cep: '60000000',
        municipio: 'Fortaleza',
        uf: 'CE',
        statusCadastro: StatusCadastro.RASCUNHO,
      }),
    );

    expect(resultado).toEqual({
      empresaId: empresa.id,
      statusCadastro: StatusCadastro.RASCUNHO,
      proximaEtapa: 'CONFIRMAR_DADOS',
      sessao: {
        accessToken: 'access-token-cadastro',
        refreshToken: 'refresh-token-cadastro',
      },
    });
  });

  it('deve criar uma sessão limitada ao cadastro de 2 horas', async () => {
    const { unitOfWork, accessTokenService, useCase } = criarCenario();

    const antes = Date.now();
    await useCase.execute(input);
    const depois = Date.now();

    const [usuario] = unitOfWork.usuarios.usuarios;
    const [sessao] = unitOfWork.sessoes.sessoes;

    expect(unitOfWork.sessoes.sessoes).toHaveLength(1);
    expect(sessao.usuarioId).toBe(usuario.id);

    // Só o hash do refresh token é guardado, nunca o token.
    expect(sessao.refreshTokenHash).toBe(
      createHash('sha256').update('refresh-token-cadastro').digest('hex'),
    );

    expect(sessao.expiraEm.getTime()).toBeGreaterThanOrEqual(
      antes + SESSAO_CADASTRO_EXPIRATION_MS,
    );
    expect(sessao.expiraEm.getTime()).toBeLessThanOrEqual(
      depois + SESSAO_CADASTRO_EXPIRATION_MS,
    );

    expect(accessTokenService.gerar).toHaveBeenCalledWith({
      sub: usuario.id,
      perfil: Perfil.MPE,
      sid: sessao.id,
      escopo: EscopoSessao.CADASTRO,
    });
  });

  it('não deve deixar empresa nem auditoria quando a emissão do token falha', async () => {
    const { unitOfWork, accessTokenService, useCase } = criarCenario();

    const falha = new Error('Falha ao assinar o token');
    accessTokenService.gerar.mockRejectedValue(falha);

    await expect(useCase.execute(input)).rejects.toBe(falha);

    expect(unitOfWork.empresas.empresas).toHaveLength(0);
    expect(unitOfWork.auditorias.auditorias).toHaveLength(0);
  });

  it('não deve criar sessão quando a OpenCNPJ falha', async () => {
    const { unitOfWork, consultarCnpj, refreshTokenGenerator, useCase } =
      criarCenario();

    consultarCnpj.execute.mockRejectedValue(new CnpjNotFoundError());

    await expect(useCase.execute(input)).rejects.toBeInstanceOf(
      CnpjNotFoundError,
    );

    expect(unitOfWork.sessoes.sessoes).toHaveLength(0);
    expect(refreshTokenGenerator.gerar).not.toHaveBeenCalled();
  });

  it('deve consultar a OpenCNPJ com o CNPJ informado', async () => {
    const { consultarCnpj, useCase } = criarCenario();

    await useCase.execute(input);

    expect(consultarCnpj.execute).toHaveBeenCalledWith('11.222.333/0001-81');
  });

  it('deve guardar apenas o hash da senha', async () => {
    const { unitOfWork, passwordHasher, useCase } = criarCenario();

    await useCase.execute(input);

    expect(passwordHasher.hash).toHaveBeenCalledWith('senha-forte-123');

    const autenticacao = await unitOfWork.usuarios.buscarParaAutenticacao(
      'responsavel@empresa.com.br',
    );

    expect(autenticacao?.senhaHash).toBe('hash-da-senha');
    expect(JSON.stringify(unitOfWork.usuarios.usuarios)).not.toContain(
      'senha-forte-123',
    );
  });

  it('deve registrar o snapshot da consulta com provedor e data', async () => {
    const { unitOfWork, useCase } = criarCenario();

    await useCase.execute(input);

    const [consulta] = unitOfWork.consultasCnpj.consultas;
    const [empresa] = unitOfWork.empresas.empresas;

    expect(consulta).toEqual(
      expect.objectContaining({
        empresaId: empresa.id,
        provedor: PROVEDOR_CONSULTA_CNPJ,
        sucesso: true,
        consultadoEm: CONSULTADO_EM,
        respostaHash: expect.stringMatching(/^[0-9a-f]{64}$/),
        dadosNormalizados: expect.objectContaining({
          cnpj: '11222333000181',
          razaoSocial: 'Empresa Teste LTDA',
          consultadoEm: CONSULTADO_EM.toISOString(),
        }),
      }),
    );
  });

  it('deve registrar a auditoria CADASTRO_MPE_INICIADO', async () => {
    const { unitOfWork, useCase } = criarCenario();

    await useCase.execute(input);

    const [auditoria] = unitOfWork.auditorias.auditorias;
    const [usuario] = unitOfWork.usuarios.usuarios;
    const [empresa] = unitOfWork.empresas.empresas;

    expect(unitOfWork.auditorias.auditorias).toHaveLength(1);
    expect(auditoria).toEqual(
      expect.objectContaining({
        acao: AuditAction.CADASTRO_MPE_INICIADO,
        autorId: usuario.id,
        entidade: 'Empresa',
        entidadeId: empresa.id,
        requestId: 'request-1',
      }),
    );
    expect(JSON.stringify(auditoria)).not.toContain('senha');
  });

  it('deve limitar textos externos ao tamanho das colunas', async () => {
    const { unitOfWork, consultarCnpj, useCase } = criarCenario();

    consultarCnpj.execute.mockResolvedValue({
      ...dadosCnpj,
      razaoSocial: 'R'.repeat(400),
      endereco: { ...dadosCnpj.endereco, numero: '9'.repeat(100) },
    });

    await useCase.execute(input);

    const [empresa] = unitOfWork.empresas.empresas;

    expect(empresa.razaoSocial).toHaveLength(255);
    expect(empresa.numero).toHaveLength(30);
  });

  it('deve rejeitar e-mail já cadastrado sem consultar a API', async () => {
    const { unitOfWork, consultarCnpj, useCase } = criarCenario();

    await unitOfWork.usuarios.criar({
      nome: 'Outro',
      email: 'responsavel@empresa.com.br',
      emailNormalizado: 'responsavel@empresa.com.br',
      senhaHash: 'x',
      perfil: Perfil.MPE,
      status: StatusUsuario.ATIVO,
    });

    await expect(useCase.execute(input)).rejects.toBeInstanceOf(
      EmailAlreadyRegisteredError,
    );

    expect(consultarCnpj.execute).not.toHaveBeenCalled();
    expect(unitOfWork.empresas.empresas).toHaveLength(0);
  });

  it.each([
    ['CNPJ inválido', new CnpjInvalidError()],
    ['CNPJ duplicado', new CnpjAlreadyRegisteredError()],
    ['CNPJ não encontrado', new CnpjNotFoundError()],
    ['serviço indisponível', new Error('Serviço indisponível')],
  ])('não deve gravar nada quando há %s', async (_nome, erro) => {
    const { unitOfWork, consultarCnpj, passwordHasher, useCase } =
      criarCenario();

    consultarCnpj.execute.mockRejectedValue(erro);

    await expect(useCase.execute(input)).rejects.toBe(erro);

    nadaFoiGravado(unitOfWork);
    expect(passwordHasher.hash).not.toHaveBeenCalled();
  });

  it('não deve deixar empresa nem auditoria quando a transação falha', async () => {
    const { unitOfWork, useCase } = criarCenario();

    const falha = new Error('Falha ao registrar a consulta');
    jest.spyOn(unitOfWork.consultasCnpj, 'registrar').mockRejectedValue(falha);

    await expect(useCase.execute(input)).rejects.toBe(falha);

    expect(unitOfWork.empresas.empresas).toHaveLength(0);
    expect(unitOfWork.auditorias.auditorias).toHaveLength(0);
  });

  it('deve traduzir conflito de e-mail ocorrido durante a transação', async () => {
    const { unitOfWork, useCase } = criarCenario();

    jest
      .spyOn(unitOfWork.usuarios, 'criar')
      .mockImplementationOnce(async () => {
        unitOfWork.usuarios.usuarios.push({
          id: 'concorrente',
          nome: 'Concorrente',
          email: 'responsavel@empresa.com.br',
          emailNormalizado: 'responsavel@empresa.com.br',
          perfil: Perfil.MPE,
          status: StatusUsuario.PENDENTE,
          primeiroAcessoPendente: false,
          criadoEm: new Date(),
          atualizadoEm: new Date(),
          inativadoEm: null,
        });

        throw new RegistroDuplicadoError();
      });

    await expect(useCase.execute(input)).rejects.toBeInstanceOf(
      EmailAlreadyRegisteredError,
    );
  });

  it('deve traduzir conflito de CNPJ ocorrido durante a transação', async () => {
    const { unitOfWork, useCase } = criarCenario();

    // A empresa concorrente já está confirmada no banco quando o conflito
    // é detectado (a transação desfeita não a afeta).
    jest
      .spyOn(unitOfWork.empresas, 'criar')
      .mockRejectedValueOnce(new RegistroDuplicadoError());

    // No banco real a transação desfaz o usuário; o fake não faz esse
    // rollback, então simulamos o e-mail como livre.
    jest
      .spyOn(unitOfWork.usuarios, 'buscarPorEmailNormalizado')
      .mockResolvedValue(null);

    jest
      .spyOn(unitOfWork.empresas, 'buscarPorCnpj')
      .mockResolvedValue({ id: 'concorrente' } as never);

    await expect(useCase.execute(input)).rejects.toBeInstanceOf(
      CnpjAlreadyRegisteredError,
    );
  });
});
