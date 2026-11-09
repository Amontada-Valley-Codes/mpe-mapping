import { describe, expect, it, jest } from '@jest/globals';

import { AuditAction } from '../../domain/audit/audit-event';
import { StatusCadastro } from '../../domain/enums';
import { FakeUnitOfWork } from '../../testing/fakes/fake-unit-of-work';
import { CadastroForaDoRascunhoError } from './errors/cadastro-fora-do-rascunho.error';
import { CadastroNaoEncontradoError } from './errors/cadastro-nao-encontrado.error';
import { ConfirmarRascunhoMpeUseCase } from './confirmar-rascunho-mpe.use-case';

describe('ConfirmarRascunhoMpeUseCase', () => {
  const input = { usuarioId: 'usuario-1', requestId: 'request-1' };

  async function criarCenario(
    status: StatusCadastro = StatusCadastro.RASCUNHO,
  ) {
    const unitOfWork = new FakeUnitOfWork();

    const empresa = await unitOfWork.empresas.criar({
      usuarioId: input.usuarioId,
      cnpj: '11222333000181',
      razaoSocial: 'Empresa Teste LTDA',
      statusCadastro: status,
    });

    return {
      unitOfWork,
      empresa,
      useCase: new ConfirmarRascunhoMpeUseCase(unitOfWork),
    };
  }

  it('deve avançar o cadastro de RASCUNHO para DOCUMENTOS_PENDENTES', async () => {
    const { unitOfWork, empresa, useCase } = await criarCenario();

    const resultado = await useCase.execute(input);

    expect(resultado).toEqual({
      empresaId: empresa.id,
      statusCadastro: StatusCadastro.DOCUMENTOS_PENDENTES,
      proximaEtapa: 'ENVIAR_DOCUMENTOS',
    });

    expect(unitOfWork.empresas.empresas[0].statusCadastro).toBe(
      StatusCadastro.DOCUMENTOS_PENDENTES,
    );
  });

  it('não deve alterar os dados da empresa, apenas o status', async () => {
    const { unitOfWork, empresa, useCase } = await criarCenario();

    await useCase.execute(input);

    expect(unitOfWork.empresas.empresas[0]).toEqual({
      ...empresa,
      statusCadastro: StatusCadastro.DOCUMENTOS_PENDENTES,
    });
  });

  it('deve registrar a auditoria CADASTRO_MPE_CONFIRMADO', async () => {
    const { unitOfWork, empresa, useCase } = await criarCenario();

    await useCase.execute(input);

    expect(unitOfWork.auditorias.auditorias).toHaveLength(1);
    expect(unitOfWork.auditorias.auditorias[0]).toEqual(
      expect.objectContaining({
        acao: AuditAction.CADASTRO_MPE_CONFIRMADO,
        autorId: 'usuario-1',
        entidade: 'Empresa',
        entidadeId: empresa.id,
        requestId: 'request-1',
        dadosAntes: { statusCadastro: StatusCadastro.RASCUNHO },
        dadosDepois: { statusCadastro: StatusCadastro.DOCUMENTOS_PENDENTES },
      }),
    );
  });

  it('deve rejeitar quando o usuário não possui empresa', async () => {
    const { unitOfWork, useCase } = await criarCenario();

    await expect(
      useCase.execute({ ...input, usuarioId: 'outro-usuario' }),
    ).rejects.toBeInstanceOf(CadastroNaoEncontradoError);

    expect(unitOfWork.auditorias.auditorias).toHaveLength(0);
  });

  it('não deve confirmar a empresa de outro usuário', async () => {
    const { unitOfWork, useCase } = await criarCenario();

    await unitOfWork.empresas.criar({
      usuarioId: 'outro-usuario',
      cnpj: '12345678000195',
      razaoSocial: 'Outra Empresa',
      statusCadastro: StatusCadastro.RASCUNHO,
    });

    await useCase.execute(input);

    const outra = unitOfWork.empresas.empresas.find(
      (empresa) => empresa.usuarioId === 'outro-usuario',
    );

    expect(outra?.statusCadastro).toBe(StatusCadastro.RASCUNHO);
  });

  it.each(
    Object.values(StatusCadastro).filter(
      (status) => status !== StatusCadastro.RASCUNHO,
    ),
  )('deve rejeitar com 409 quando o cadastro está em %s', async (status) => {
    const { unitOfWork, useCase } = await criarCenario(status);

    const erro = await useCase.execute(input).catch((e: unknown) => e);

    expect(erro).toBeInstanceOf(CadastroForaDoRascunhoError);
    expect((erro as CadastroForaDoRascunhoError).statusCode).toBe(409);
    expect(unitOfWork.empresas.empresas[0].statusCadastro).toBe(status);
    expect(unitOfWork.auditorias.auditorias).toHaveLength(0);
  });

  it('deve rejeitar a segunda confirmação', async () => {
    const { useCase } = await criarCenario();

    await useCase.execute(input);

    await expect(useCase.execute(input)).rejects.toBeInstanceOf(
      CadastroForaDoRascunhoError,
    );
  });

  it('deve desfazer a mudança de status se a auditoria falhar', async () => {
    const { unitOfWork, useCase } = await criarCenario();

    const falha = new Error('Falha ao registrar auditoria');
    jest.spyOn(unitOfWork.auditorias, 'registrar').mockRejectedValue(falha);

    await expect(useCase.execute(input)).rejects.toBe(falha);

    expect(unitOfWork.empresas.empresas[0].statusCadastro).toBe(
      StatusCadastro.RASCUNHO,
    );
  });
});
