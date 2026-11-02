import { beforeEach, describe, expect, it } from '@jest/globals';

import { Perfil, StatusUsuario, TipoConsentimento } from '../../domain/enums';
import { HmacAssinadorDeDescadastro } from '../../infrastructure/auth/hmac-assinador-de-descadastro';
import { FakeUnitOfWork } from '../../testing/fakes/fake-unit-of-work';
import { DescadastrarComunicacoesUseCase } from './descadastrar-comunicacoes.use-case';
import { TokenDescadastroInvalidoError } from './errors/token-descadastro-invalido.error';

describe('DescadastrarComunicacoesUseCase', () => {
  const assinador = new HmacAssinadorDeDescadastro('a'.repeat(32));

  let unitOfWork: FakeUnitOfWork;
  let usuarioId: string;

  beforeEach(async () => {
    unitOfWork = new FakeUnitOfWork();

    const usuario = await unitOfWork.usuarios.criar({
      nome: 'Maria Souza',
      email: 'maria@exemplo.com',
      emailNormalizado: 'maria@exemplo.com',
      senhaHash: 'hash',
      perfil: Perfil.CADASTRADO,
      status: StatusUsuario.ATIVO,
    });

    usuarioId = usuario.id;

    await unitOfWork.consentimentos.registrar({
      usuarioId,
      tipo: TipoConsentimento.NEWSLETTER,
      versaoTermo: '2026-10',
    });

    await unitOfWork.consentimentos.registrar({
      usuarioId,
      tipo: TipoConsentimento.ALERTAS,
      versaoTermo: '2026-10',
    });
  });

  it('revoga todos os consentimentos ativos do usuário', async () => {
    const useCase = new DescadastrarComunicacoesUseCase(unitOfWork, assinador);

    const resultado = await useCase.execute({
      token: assinador.gerar(usuarioId),
      requestId: 'req-1',
    });

    const ativos =
      await unitOfWork.consentimentos.listarAtivosPorUsuario(usuarioId);

    expect(resultado.revogados).toBe(2);
    expect(ativos).toHaveLength(0);
  });

  it('preserva o histórico: o consentimento fica com revogadoEm, não é apagado', async () => {
    const useCase = new DescadastrarComunicacoesUseCase(unitOfWork, assinador);

    await useCase.execute({
      token: assinador.gerar(usuarioId),
      requestId: 'req-1',
    });

    expect(unitOfWork.consentimentos.consentimentos).toHaveLength(2);
    expect(
      unitOfWork.consentimentos.consentimentos.every(
        (item) => item.revogadoEm !== null,
      ),
    ).toBe(true);
  });

  it('não desativa a conta', async () => {
    const useCase = new DescadastrarComunicacoesUseCase(unitOfWork, assinador);

    await useCase.execute({
      token: assinador.gerar(usuarioId),
      requestId: 'req-1',
    });

    const usuario = await unitOfWork.usuarios.buscarPorId(usuarioId);

    expect(usuario?.status).toBe(StatusUsuario.ATIVO);
  });

  it('é idempotente: clicar de novo não dá erro nem duplica a auditoria', async () => {
    const useCase = new DescadastrarComunicacoesUseCase(unitOfWork, assinador);
    const token = assinador.gerar(usuarioId);

    await useCase.execute({ token, requestId: 'req-1' });
    const segunda = await useCase.execute({ token, requestId: 'req-2' });

    expect(segunda.revogados).toBe(0);
    expect(unitOfWork.auditorias.auditorias).toHaveLength(1);
  });

  it('rejeita um token forjado e não revoga nada', async () => {
    const useCase = new DescadastrarComunicacoesUseCase(unitOfWork, assinador);

    await expect(
      useCase.execute({ token: 'qualquer.coisa', requestId: 'req-1' }),
    ).rejects.toBeInstanceOf(TokenDescadastroInvalidoError);

    const ativos =
      await unitOfWork.consentimentos.listarAtivosPorUsuario(usuarioId);

    expect(ativos).toHaveLength(2);
  });

  it('rejeita um token válido de um usuário que não existe', async () => {
    const useCase = new DescadastrarComunicacoesUseCase(unitOfWork, assinador);

    await expect(
      useCase.execute({
        token: assinador.gerar('usuario-inexistente'),
        requestId: 'req-1',
      }),
    ).rejects.toBeInstanceOf(TokenDescadastroInvalidoError);
  });

  it('audita o descadastro sem registrar o token', async () => {
    const useCase = new DescadastrarComunicacoesUseCase(unitOfWork, assinador);
    const token = assinador.gerar(usuarioId);

    await useCase.execute({ token, requestId: 'req-1' });

    expect(unitOfWork.auditorias.auditorias[0]).toMatchObject({
      acao: 'COMUNICACOES_DESCADASTRADAS',
    });
    expect(JSON.stringify(unitOfWork.auditorias.auditorias)).not.toContain(
      token,
    );
  });
});
