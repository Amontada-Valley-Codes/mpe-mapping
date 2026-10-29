import { beforeEach, describe, expect, it } from '@jest/globals';

import { VERSAO_TERMO_COMUNICACOES } from '../../domain/consentimento/versao-termo';
import {
  Perfil,
  StatusUsuario,
  TipoConsentimento,
} from '../../domain/enums';
import { FakeEnviadorDeEmail } from '../../testing/fakes/fake-enviador-de-email';
import { FakeUnitOfWork } from '../../testing/fakes/fake-unit-of-work';
import type { PasswordHasher } from '../auth/ports/password-hasher';
import { EmailAlreadyRegisteredError } from '../empresas/errors/email-already-registered.error';
import { CadastrarUsuarioLeveUseCase } from './cadastrar-usuario-leve.use-case';
import { hashDoToken } from './hash-do-token';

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
  interesse: 'ACOMPANHAR_MUNICIPIO',
  aceitaNewsletter: true,
  aceitaAlertas: false,
  requestId: 'req-1',
};

describe('CadastrarUsuarioLeveUseCase', () => {
  let unitOfWork: FakeUnitOfWork;
  let enviador: FakeEnviadorDeEmail;
  let useCase: CadastrarUsuarioLeveUseCase;

  beforeEach(() => {
    unitOfWork = new FakeUnitOfWork();
    enviador = new FakeEnviadorDeEmail();
    useCase = new CadastrarUsuarioLeveUseCase(
      unitOfWork,
      passwordHasher,
      { gerar: () => crypto.randomUUID() },
      enviador,
    );
  });

  it('cria o usuário CADASTRADO como PENDENTE, com e-mail normalizado', async () => {
    const resultado = await useCase.execute(entrada);

    const usuario = await unitOfWork.usuarios.buscarPorId(resultado.usuarioId);

    expect(usuario).toMatchObject({
      perfil: Perfil.CADASTRADO,
      status: StatusUsuario.PENDENTE,
      emailNormalizado: 'maria@exemplo.com',
      codigoMunicipio: '2301000',
    });
    expect(resultado.proximaEtapa).toBe('CONFIRMAR_EMAIL');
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
      tipo: TipoConsentimento.NEWSLETTER,
      versaoTermo: VERSAO_TERMO_COMUNICACOES,
    });
  });

  it('cria a conta sem nenhum consentimento quando nada foi marcado', async () => {
    const resultado = await useCase.execute({
      ...entrada,
      aceitaNewsletter: false,
      aceitaAlertas: false,
    });

    const consentimentos =
      await unitOfWork.consentimentos.listarAtivosPorUsuario(
        resultado.usuarioId,
      );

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

  it('envia o e-mail de confirmação e guarda só o hash do token', async () => {
    const resultado = await useCase.execute(entrada);

    expect(enviador.enviados).toHaveLength(1);

    const { token, para } = enviador.enviados[0];

    expect(para).toBe('Maria@Exemplo.com');

    const registros = unitOfWork.tokensConfirmacaoEmail.tokens;

    expect(registros).toHaveLength(1);
    expect(registros[0].usuarioId).toBe(resultado.usuarioId);
    expect(registros[0].tokenHash).toBe(hashDoToken(token));
    expect(registros[0].tokenHash).not.toBe(token);
  });
});