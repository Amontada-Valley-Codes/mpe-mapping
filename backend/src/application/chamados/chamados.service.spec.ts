import { NotFoundException } from '@nestjs/common';
import type {
  Chamado,
  ChamadoRepository,
} from '../../domain/repositories/chamado.repository';
import { ChamadosService } from './chamados.service';

const base: Chamado = {
  id: 'c1',
  usuarioId: 'u1',
  usuarioNome: 'Empresa',
  usuarioEmail: 'empresa@atlas.com',
  assunto: 'Erro no PDF',
  status: 'ABERTO',
  criadoEm: new Date(),
  atualizadoEm: new Date(),
  mensagens: [],
};

function montar(chamado: Chamado | null = base) {
  const adicionarMensagem = jest.fn().mockResolvedValue(chamado);
  const repositorio: jest.Mocked<ChamadoRepository> = {
    criar: jest.fn(),
    buscar: jest.fn().mockResolvedValue(chamado),
    listarDoUsuario: jest.fn(),
    listar: jest.fn(),
    adicionarMensagem,
    atualizarStatus: jest.fn().mockResolvedValue(chamado),
  };
  return { service: new ChamadosService(repositorio), adicionarMensagem };
}

describe('ChamadosService', () => {
  it('outro usuário recebe 404 no chamado de alguém', async () => {
    const { service } = montar();
    await expect(
      service.detalhar('c1', { id: 'u2', perfil: 'GESTOR' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('admin vê qualquer chamado', async () => {
    const { service } = montar();
    await expect(
      service.detalhar('c1', { id: 'adm', perfil: 'ADMIN' }),
    ).resolves.toBe(base);
  });

  it('resposta da equipe põe o chamado em andamento', async () => {
    const { service, adicionarMensagem } = montar();
    await service.responder('c1', { id: 'adm', perfil: 'ADMIN' }, ' Olá ');
    expect(adicionarMensagem).toHaveBeenCalledWith({
      chamadoId: 'c1',
      autorId: 'adm',
      daEquipe: true,
      texto: 'Olá',
      novoStatus: 'EM_ANDAMENTO',
    });
  });

  it('nova mensagem de quem abriu reabre o chamado resolvido', async () => {
    const { service, adicionarMensagem } = montar({
      ...base,
      status: 'RESOLVIDO',
    });
    await service.responder('c1', { id: 'u1', perfil: 'MPE' }, 'Voltou');
    expect(adicionarMensagem).toHaveBeenCalledWith(
      expect.objectContaining({ daEquipe: false, novoStatus: 'ABERTO' }),
    );
  });

  it('mudar status de chamado inexistente dá 404', async () => {
    const { service } = montar(null);
    await expect(service.mudarStatus('x', 'RESOLVIDO')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
