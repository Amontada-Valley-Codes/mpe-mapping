import { StatusCadastro, TipoDecisaoCadastro, TipoDocumento } from '../enums';
import type { DecisaoCadastroEntity } from '../entities/decisao-cadastro.entity';
import { criarDocumento } from '../../testing/builders/cadastro-admin.builder';
import { montarHistoricoCorrecoes } from './historico-correcoes';

function decisao(
  sobrescrever: Partial<DecisaoCadastroEntity>,
): DecisaoCadastroEntity {
  return {
    id: 'd1',
    empresaId: 'e1',
    autorId: 'admin',
    tipo: TipoDecisaoCadastro.SOLICITAR_CORRECAO,
    statusAnterior: StatusCadastro.EM_ANALISE,
    statusNovo: StatusCadastro.CORRECAO_NECESSARIA,
    motivo: 'Borrado.',
    tipoDocumento: TipoDocumento.CARTAO_CNPJ,
    requestId: 'r',
    criadoEm: new Date('2026-10-10T10:00:00Z'),
    ...sobrescrever,
  };
}

describe('montarHistoricoCorrecoes', () => {
  it('considera só decisões de solicitação de correção', () => {
    const historico = montarHistoricoCorrecoes(
      [
        decisao({ id: 'a' }),
        decisao({ id: 'b', tipo: TipoDecisaoCadastro.REJEITAR }),
        decisao({ id: 'c', tipo: TipoDecisaoCadastro.APROVAR }),
      ],
      [],
    );

    expect(historico.map((item) => item.id)).toEqual(['a']);
  });

  it('fica ABERTA sem novo envio e ATENDIDA com versão enviada depois', () => {
    const antes = criarDocumento('e1', TipoDocumento.CARTAO_CNPJ, {
      criadoEm: new Date('2026-10-09T10:00:00Z'),
    });
    const depois = criarDocumento('e1', TipoDocumento.CARTAO_CNPJ, {
      versao: 2,
      criadoEm: new Date('2026-10-11T10:00:00Z'),
    });

    expect(montarHistoricoCorrecoes([decisao({})], [antes])[0].estado).toBe(
      'ABERTA',
    );
    expect(
      montarHistoricoCorrecoes([decisao({})], [antes, depois])[0].estado,
    ).toBe('ATENDIDA');
  });

  it('um novo envio de outro tipo não atende a correção', () => {
    const outroTipo = criarDocumento('e1', TipoDocumento.CONTRATO_SOCIAL, {
      criadoEm: new Date('2026-10-11T10:00:00Z'),
    });

    expect(
      montarHistoricoCorrecoes([decisao({})], [outroTipo])[0].estado,
    ).toBe('ABERTA');
  });

  it('ordena da mais recente para a mais antiga', () => {
    const historico = montarHistoricoCorrecoes(
      [
        decisao({ id: 'velha', criadoEm: new Date('2026-10-01T10:00:00Z') }),
        decisao({ id: 'nova', criadoEm: new Date('2026-10-20T10:00:00Z') }),
      ],
      [],
    );

    expect(historico.map((item) => item.id)).toEqual(['nova', 'velha']);
  });
});
