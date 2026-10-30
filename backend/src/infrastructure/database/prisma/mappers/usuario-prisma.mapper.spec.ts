import {
  describe,
  expect,
  it,
} from '@jest/globals';

import {
  UsuarioPrismaMapper,
  usuarioSeguroSelect,
} from './usuario-prisma.mapper';

describe('UsuarioPrismaMapper', () => {
  it('não deve selecionar senhaHash em consultas comuns', () => {
    expect(usuarioSeguroSelect).not.toHaveProperty(
      'senhaHash',
    );
  });

  it('deve selecionar somente os campos seguros esperados', () => {
    expect(usuarioSeguroSelect).toEqual({
      id: true,
      nome: true,
      email: true,
      emailNormalizado: true,
      perfil: true,
      status: true,
      primeiroAcessoPendente: true,
      codigoMunicipio: true,
      interesse: true,
      criadoEm: true,
      atualizadoEm: true,
      inativadoEm: true,
    });
  });

  it('mapper não deve devolver senhaHash para o domínio', () => {
    const usuario = UsuarioPrismaMapper.paraDominio({
      id: 'usuario-1',
      nome: 'Usuário Teste',
      email: 'teste@example.com',
      emailNormalizado: 'teste@example.com',
      perfil: 'ADMIN',
      status: 'ATIVO',
      primeiroAcessoPendente: true,
      codigoMunicipio: null,
      interesse: null,
      criadoEm: new Date(),
      atualizadoEm: new Date(),
      inativadoEm: null,
    });

    expect(usuario).not.toHaveProperty('senhaHash');
  });
});