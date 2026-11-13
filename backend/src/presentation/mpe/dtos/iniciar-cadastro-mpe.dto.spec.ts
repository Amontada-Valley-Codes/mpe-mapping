import { describe, expect, it } from '@jest/globals';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { IniciarCadastroMpeDto } from './iniciar-cadastro-mpe.dto';

const corpoValido = {
  responsavelNome: 'Maria da Silva',
  email: 'responsavel@empresa.com.br',
  senha: 'Senha-forte-123',
  cnpj: '11222333000181',
};

async function validar(alteracao: Record<string, unknown> = {}) {
  const dto = plainToInstance(IniciarCadastroMpeDto, {
    ...corpoValido,
    ...alteracao,
  });

  const erros = await validate(dto);

  return { dto, campos: erros.map((erro) => erro.property) };
}

describe('IniciarCadastroMpeDto', () => {
  it('deve aceitar um corpo válido', async () => {
    const { campos } = await validar();

    expect(campos).toHaveLength(0);
  });

  it('deve aceitar um CNPJ formatado', async () => {
    const { campos } = await validar({ cnpj: '11.222.333/0001-81' });

    expect(campos).toHaveLength(0);
  });

  it('deve remover espaços do nome e do e-mail', async () => {
    const { dto, campos } = await validar({
      responsavelNome: '  Maria da Silva  ',
      email: '  responsavel@empresa.com.br ',
    });

    expect(campos).toHaveLength(0);
    expect(dto.responsavelNome).toBe('Maria da Silva');
    expect(dto.email).toBe('responsavel@empresa.com.br');
  });

  it.each([
    ['nome vazio', { responsavelNome: '   ' }, 'responsavelNome'],
    [
      'nome muito longo',
      { responsavelNome: 'A'.repeat(151) },
      'responsavelNome',
    ],
    ['e-mail inválido', { email: 'nao-e-email' }, 'email'],
    ['senha curta', { senha: 'Ab1!xyz' }, 'senha'],
    ['senha sem maiúscula', { senha: 'senha-forte-123' }, 'senha'],
    ['senha sem minúscula', { senha: 'SENHA-FORTE-123' }, 'senha'],
    ['senha sem número', { senha: 'Senha-forte-abc' }, 'senha'],
    ['senha sem símbolo', { senha: 'SenhaForte123' }, 'senha'],
    ['senha longa demais', { senha: 'a'.repeat(129) }, 'senha'],
    ['senha que não é texto', { senha: 12345678 }, 'senha'],
    ['CNPJ com poucos dígitos', { cnpj: '123' }, 'cnpj'],
    ['CNPJ com letras', { cnpj: '1122233300018A' }, 'cnpj'],
  ])('deve rejeitar %s', async (_nome, alteracao, campo) => {
    const { campos } = await validar(alteracao);

    expect(campos).toContain(campo);
  });

  it.each(['responsavelNome', 'email', 'senha', 'cnpj'])(
    'deve rejeitar quando %s não é informado',
    async (campo) => {
      const { campos } = await validar({ [campo]: undefined });

      expect(campos).toContain(campo);
    },
  );
});
