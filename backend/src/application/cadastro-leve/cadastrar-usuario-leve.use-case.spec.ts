import { beforeEach, describe, expect, it } from '@jest/globals';

import { VERSAO_TERMO_COMUNICACOES } from '../../domain/consentimento/versao-termo';
import { Perfil, StatusUsuario, TipoConsentimento } from '../../domain/enums';
import { FakeUnitOfWork } from '../../testing/fakes/fake-unit-of-work';
import type { PasswordHasher } from '../auth/ports/password-hasher';
import { EmailAlreadyRegisteredError } from '../empresas/errors/email-already-registered.error';
import { CadastrarUsuarioLeveUseCase } from './cadastrar-usuario-leve.use-case';

const passwordHasher: PasswordHasher = {
  hash: async (senha) => `hash:${senha}`,
  verify: async (hash, senha) => hash === `hash:${senha}`,
  needsRehash: async () => false,
};

const entrada = {
  nome: 'Maria Souza',
  email: ' Maria@Exemplo.com ',
  senha: 'senha-segura-123',
  codigoMunicipio: '2301000',
  aceitaAlertas: true,
  requestId: 'req-1',
};

describe('CadastrarUsuarioLeveUseCase', () => {
  let unitOfWork: FakeUnitOfWork;
  let useCase: CadastrarUsuarioLeveUseCase;

  beforeEach(() => {
    unitOfWork = new FakeUnitOfWork();
    useCase = new CadastrarUsuarioLeveUseCase(unitOfWork, passwordHasher);
  });

  it('cria o usuário CADASTRADO já ATIVO, com e-mail normalizado', async () => {
    const resultado = await useCase.execute(entrada);

    const usuario = await unitOfWork.usuarios.buscarPorId(resultado.usuarioId);

    expect(usuario).toMatchObject({
      perfil: Perfil.CADASTRADO,
      status: StatusUsuario.ATIVO,
      emailNormalizado: 'maria@exemplo.com',
      codigoMunicipio: '2301000',
    });
    expect(resultado.proximaEtapa).toBe('ENTRAR');
  });

  it('não guarda a senha em texto', async () => {
    await useCase.execute(entrada);

    const credenciais =
      await unitOfWork.usuarios.buscarParaAutenticacao('maria@exemplo.com');

    expect(credenciais?.senhaHash).toBeDefined();
    expect(credenciais?.senhaHash).not.toBe(entrada.senha);
  });

  it('registra só os consentimentos aceitos, com a versão do termo', async () => {
    const resultado = await useCase.execute(entrada);

    const consentimentos =
      await unitOfWork.consentimentos.listarAtivosPorUsuario(
        resultado.usuarioId,
      );

    expect(consentimentos).toHaveLength(1);
    expect(consentimentos[0]).toMatchObject({
      tipo: TipoConsentimento.ALERTAS,
      versaoTermo: VERSAO_TERMO_COMUNICACOES,
    });
  });

  it('cria a conta sem nenhum consentimento quando nada foi marcado', async () => {
    const resultado = await useCase.execute({
      ...entrada,
      aceitaAlertas: false,
    });

    const consentimentos =
      await unitOfWork.consentimentos.listarAtivosPorUsuario(
        resultado.usuarioId,
      );

    expect(consentimentos).toHaveLength(0);
  });

  it('cria a conta sem município nem consentimento quando os campos não vêm (Gestor Público)', async () => {
    const { codigoMunicipio, aceitaAlertas, ...semOpcionais } = entrada;
    void codigoMunicipio;
    void aceitaAlertas;

    const resultado = await useCase.execute(semOpcionais);

    const usuario = await unitOfWork.usuarios.buscarPorId(resultado.usuarioId);
    const consentimentos =
      await unitOfWork.consentimentos.listarAtivosPorUsuario(
        resultado.usuarioId,
      );

    expect(usuario?.codigoMunicipio).toBeNull();
    expect(consentimentos).toHaveLength(0);
  });

  it('rejeita e-mail já cadastrado, mesmo com maiúsculas diferentes', async () => {
    await useCase.execute(entrada);

    await expect(
      useCase.execute({ ...entrada, email: 'MARIA@exemplo.com' }),
    ).rejects.toBeInstanceOf(EmailAlreadyRegisteredError);
  });

  it('audita o cadastro sem registrar e-mail nem senha', async () => {
    await useCase.execute(entrada);

    expect(unitOfWork.auditorias.auditorias).toHaveLength(1);
    expect(unitOfWork.auditorias.auditorias[0]).toMatchObject({
      acao: 'CADASTRO_LEVE_CRIADO',
    });

    const registro = JSON.stringify(unitOfWork.auditorias.auditorias);

    expect(registro).not.toContain('maria@exemplo.com');
    expect(registro).not.toContain(entrada.senha);
  });

  it('não cria token de confirmação: a conta já nasce ativa', async () => {
    await useCase.execute(entrada);

    expect(unitOfWork.tokensConfirmacaoEmail.tokens).toHaveLength(0);
  });
});
