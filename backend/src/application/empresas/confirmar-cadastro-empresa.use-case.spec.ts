import { describe, expect, it, jest } from '@jest/globals';
import type { EmpresaRepository } from '../../domain/repositories/empresa.repository';
import { CnpjInvalidError } from './errors/cnpj-invalid.error';
import { CnpjAlreadyRegisteredError } from './errors/cnpj-already-registered.error';
import { ConfirmarCadastroEmpresaUseCase } from './confirmar-cadastro-empresa.use-case';

describe('ConfirmarCadastroEmpresaUseCase', () => {
  const criarRepositorio = (
    empresaPorCnpj: unknown = null,
    empresaPorUsuario: unknown = null,
  ) =>
    ({
      buscarPorCnpj: jest
        .fn<(cnpj: string) => Promise<never>>()
        .mockResolvedValue(empresaPorCnpj as never),

      buscarPorUsuarioId: jest
        .fn<(usuarioId: string) => Promise<never>>()
        .mockResolvedValue(empresaPorUsuario as never),

      criar: jest.fn<(...args: never[]) => Promise<never>>().mockResolvedValue({
        id: 'empresa-1',
        cnpj: '12345678000195',
        razaoSocial: 'Empresa Teste LTDA',
      } as never),
    }) as unknown as EmpresaRepository;

  const dados = {
    usuarioId: 'usuario-1',
    cnpj: '12.345.678/0001-95',
    razaoSocial: ' Empresa Teste LTDA ',
    municipio: 'Fortaleza',
  };

  it('deve persistir os dados somente após a confirmação', async () => {
    const repositorio = criarRepositorio();
    const casoDeUso = new ConfirmarCadastroEmpresaUseCase(repositorio);

    await casoDeUso.execute(dados);

    expect(repositorio.criar).toHaveBeenCalledWith(
      expect.objectContaining({
        usuarioId: 'usuario-1',
        cnpj: '12345678000195',
        razaoSocial: 'Empresa Teste LTDA',
        municipio: 'Fortaleza',
      }),
    );
  });

  it('deve rejeitar um CNPJ inválido sem persistir', async () => {
    const repositorio = criarRepositorio();
    const casoDeUso = new ConfirmarCadastroEmpresaUseCase(repositorio);

    await expect(
      casoDeUso.execute({
        ...dados,
        cnpj: '123',
      }),
    ).rejects.toBeInstanceOf(CnpjInvalidError);

    expect(repositorio.criar).not.toHaveBeenCalled();
  });

  it('deve rejeitar um CNPJ já cadastrado', async () => {
    const repositorio = criarRepositorio({
      id: 'empresa-existente',
    });
    const casoDeUso = new ConfirmarCadastroEmpresaUseCase(repositorio);

    await expect(casoDeUso.execute(dados)).rejects.toBeInstanceOf(
      CnpjAlreadyRegisteredError,
    );

    expect(repositorio.criar).not.toHaveBeenCalled();
  });

  it('deve rejeitar um usuário que já possui empresa', async () => {
    const repositorio = criarRepositorio(null, {
      id: 'empresa-do-usuario',
    });
    const casoDeUso = new ConfirmarCadastroEmpresaUseCase(repositorio);

    await expect(casoDeUso.execute(dados)).rejects.toThrow(
      'Este usuário já possui uma empresa cadastrada.',
    );

    expect(repositorio.criar).not.toHaveBeenCalled();
  });

  it('deve rejeitar uma razão social vazia', async () => {
    const repositorio = criarRepositorio();
    const casoDeUso = new ConfirmarCadastroEmpresaUseCase(repositorio);

    await expect(
      casoDeUso.execute({
        ...dados,
        razaoSocial: '',
      }),
    ).rejects.toThrow('A razão social é obrigatória.');

    expect(repositorio.criar).not.toHaveBeenCalled();
  });

  it('deve rejeitar uma razão social composta apenas por espaços', async () => {
    const repositorio = criarRepositorio();
    const casoDeUso = new ConfirmarCadastroEmpresaUseCase(repositorio);

    await expect(
      casoDeUso.execute({
        ...dados,
        razaoSocial: '   ',
      }),
    ).rejects.toThrow('A razão social é obrigatória.');

    expect(repositorio.criar).not.toHaveBeenCalled();
  });

  it('deve rejeitar uma razão social com mais de 255 caracteres', async () => {
    const repositorio = criarRepositorio();
    const casoDeUso = new ConfirmarCadastroEmpresaUseCase(repositorio);

    await expect(
      casoDeUso.execute({
        ...dados,
        razaoSocial: 'A'.repeat(256),
      }),
    ).rejects.toThrow('A razão social deve ter no máximo 255 caracteres.');

    expect(repositorio.criar).not.toHaveBeenCalled();
  });
});
