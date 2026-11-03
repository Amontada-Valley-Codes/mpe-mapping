import { AuditAction } from '../../../domain/audit/audit-event';
import {
  ResultadoConferencia,
  StatusCadastro,
  StatusDocumento,
  TipoDecisaoCadastro,
  TipoDocumento,
} from '../../../domain/enums';
import {
  criarDocumento,
  semearCadastro,
} from '../../../testing/builders/cadastro-admin.builder';
import { FakeUnitOfWork } from '../../../testing/fakes/fake-unit-of-work';
import { CadastroNaoEncontradoAdminError } from '../errors/cadastro-admin.errors';
import { BuscarDetalheCadastroService } from './buscar-detalhe-cadastro.service';

describe('BuscarDetalheCadastroService', () => {
  let unitOfWork: FakeUnitOfWork;
  let service: BuscarDetalheCadastroService;

  beforeEach(() => {
    unitOfWork = new FakeUnitOfWork();
    service = new BuscarDetalheCadastroService(unitOfWork);
  });

  const buscar = (empresaId: string, adminId = 'admin-1') =>
    service.executar({ empresaId, adminId, requestId: 'req-d' });

  it('monta cabeçalho, dados declarados e os quatro documentos', async () => {
    const { empresa, usuarioMpe } = semearCadastro(unitOfWork);

    const detalhe = await buscar(empresa.id);

    expect(detalhe.cabecalho).toMatchObject({
      empresaId: empresa.id,
      cnpj: empresa.cnpj,
      statusCadastro: StatusCadastro.EM_ANALISE,
      solicitadoEm: empresa.criadoEm,
      responsavel: { nome: usuarioMpe.nome, email: usuarioMpe.email },
    });
    expect(detalhe.dadosDeclarados.endereco).toMatchObject({ municipio: 'Fortaleza', uf: 'CE' });
    expect(detalhe.documentos.map((d) => d.tipo)).toEqual([
      TipoDocumento.CARTAO_CNPJ,
      TipoDocumento.CONTRATO_SOCIAL,
      TipoDocumento.COMPROVANTE_ENDERECO,
      TipoDocumento.DOCUMENTO_SOCIO,
    ]);
    expect(detalhe.documentos.every((d) => d.presente && d.status === StatusDocumento.LIDO)).toBe(
      true,
    );
  });

  it('marca como ausente o tipo sem documento, sem inventar dados', async () => {
    const { empresa } = semearCadastro(unitOfWork, {
      tiposPresentes: [TipoDocumento.CARTAO_CNPJ],
    });

    const detalhe = await buscar(empresa.id);
    const ausente = detalhe.documentos.find((d) => d.tipo === TipoDocumento.DOCUMENTO_SOCIO);

    expect(ausente).toMatchObject({
      presente: false,
      documentoId: null,
      status: null,
      versao: null,
      processamento: null,
    });
  });

  it('nunca expõe storageKey, hash do arquivo nem hash da consulta externa', async () => {
    const { empresa } = semearCadastro(unitOfWork);

    await unitOfWork.consultasCnpj.registrar({
      empresaId: empresa.id,
      provedor: 'opencnpj',
      dadosNormalizados: { cnpj: empresa.cnpj, razaoSocial: 'Empresa Teste LTDA' },
      respostaHash: 'h'.repeat(64),
      sucesso: true,
      consultadoEm: new Date('2026-10-02T09:00:00Z'),
    });

    const serializado = JSON.stringify(await buscar(empresa.id));

    expect(serializado).not.toContain('storageKey');
    expect(serializado).not.toContain('privado/');
    expect(serializado).not.toContain('a'.repeat(64));
    expect(serializado).not.toContain('h'.repeat(64));
    expect(serializado).not.toContain('usuarioId');
  });

  it('traz os dados da OpenCNPJ separados dos declarados', async () => {
    const { empresa } = semearCadastro(unitOfWork);

    await unitOfWork.consultasCnpj.registrar({
      empresaId: empresa.id,
      provedor: 'opencnpj',
      dadosNormalizados: { cnpj: empresa.cnpj, razaoSocial: 'Razão da Receita SA' },
      sucesso: true,
      consultadoEm: new Date('2026-10-02T09:00:00Z'),
    });

    const detalhe = await buscar(empresa.id);

    expect(detalhe.dadosOpenCnpj).toMatchObject({
      provedor: 'opencnpj',
      sucesso: true,
      dados: { razaoSocial: 'Razão da Receita SA' },
    });
    expect(detalhe.dadosDeclarados.razaoSocial).toBe('Empresa Teste LTDA');
  });

  it('devolve dadosOpenCnpj nulo e conferência vazia quando não há registros', async () => {
    const { empresa } = semearCadastro(unitOfWork);

    const detalhe = await buscar(empresa.id);

    expect(detalhe.dadosOpenCnpj).toBeNull();
    expect(detalhe.conferencia.campos).toEqual([]);
    expect(detalhe.conferencia.resumo.divergentes).toBe(0);
  });

  it('inclui divergências apenas da versão atual dos documentos', async () => {
    const { empresa, documentos } = semearCadastro(unitOfWork);
    const antigo = criarDocumento(empresa.id, TipoDocumento.CARTAO_CNPJ, {
      atual: false,
      versao: 0,
    });
    unitOfWork.documentos.documentos.push(antigo);

    unitOfWork.conferencias.conferencias.push(
      {
        id: 'c1',
        empresaId: empresa.id,
        documentoId: documentos[0].id,
        campo: 'razaoSocial',
        fonteReferencia: 'opencnpj',
        fonteDocumento: 'cartao_cnpj',
        valorReferencia: 'A',
        valorExtraido: 'B',
        resultado: ResultadoConferencia.DIVERGENTE,
        confianca: 0.9,
        detalhes: null,
        criadoEm: new Date(),
      },
      {
        id: 'c2',
        empresaId: empresa.id,
        documentoId: antigo.id,
        campo: 'cnpj',
        fonteReferencia: 'opencnpj',
        fonteDocumento: 'cartao_cnpj',
        valorReferencia: '1',
        valorExtraido: '2',
        resultado: ResultadoConferencia.DIVERGENTE,
        confianca: 0.9,
        detalhes: null,
        criadoEm: new Date(),
      },
    );

    const detalhe = await buscar(empresa.id);

    expect(detalhe.conferencia.campos.map((c) => c.campo)).toEqual(['razaoSocial']);
    expect(detalhe.conferencia.resumo.divergentes).toBe(1);
  });

  it('mostra o resultado do processamento de cada documento', async () => {
    const { empresa, documentos } = semearCadastro(unitOfWork);

    await unitOfWork.processamentos.criar({
      documentoId: documentos[0].id,
      versao: 1,
      jobId: 'job-1',
    });
    await unitOfWork.processamentos.concluir(documentos[0].id, new Date('2026-10-03T11:00:00Z'));

    const detalhe = await buscar(empresa.id);

    expect(detalhe.documentos[0].processamento).toMatchObject({
      concluidoEm: new Date('2026-10-03T11:00:00Z'),
      erroCodigo: null,
    });
  });

  it('lista o histórico de correções e marca como atendida a que ganhou nova versão', async () => {
    const { admin, empresa } = semearCadastro(unitOfWork, {
      statusCadastro: StatusCadastro.CORRECAO_NECESSARIA,
    });

    const decisao = await unitOfWork.decisoes.criar({
      empresaId: empresa.id,
      autorId: admin.id,
      tipo: TipoDecisaoCadastro.SOLICITAR_CORRECAO,
      statusAnterior: StatusCadastro.EM_ANALISE,
      statusNovo: StatusCadastro.CORRECAO_NECESSARIA,
      motivo: 'Borrado.',
      tipoDocumento: TipoDocumento.CONTRATO_SOCIAL,
      requestId: 'r',
    });

    let detalhe = await buscar(empresa.id);

    expect(detalhe.historicoCorrecoes).toEqual([
      expect.objectContaining({
        id: decisao.id,
        tipoDocumento: TipoDocumento.CONTRATO_SOCIAL,
        motivo: 'Borrado.',
        estado: 'ABERTA',
      }),
    ]);

    unitOfWork.documentos.documentos.push(
      criarDocumento(empresa.id, TipoDocumento.CONTRATO_SOCIAL, {
        versao: 2,
        criadoEm: new Date(Date.now() + 60_000),
      }),
    );

    detalhe = await buscar(empresa.id);

    expect(detalhe.historicoCorrecoes[0].estado).toBe('ATENDIDA');
  });

  it('lista todas as versões de cada documento, da mais nova para a mais antiga', async () => {
    const { empresa, documentos } = semearCadastro(unitOfWork);
    documentos[0].atual = false;
    documentos[0].status = StatusDocumento.ILEGIVEL;

    const v2 = criarDocumento(empresa.id, TipoDocumento.CARTAO_CNPJ, {
      versao: 2,
      status: StatusDocumento.LIDO,
    });
    unitOfWork.documentos.documentos.push(v2);

    const detalhe = await buscar(empresa.id);
    const cartao = detalhe.documentos.find((d) => d.tipo === TipoDocumento.CARTAO_CNPJ);

    expect(cartao).toMatchObject({ documentoId: v2.id, versao: 2 });
    expect(cartao?.versoes).toEqual([
      expect.objectContaining({ versao: 2, atual: true, status: StatusDocumento.LIDO }),
      expect.objectContaining({ versao: 1, atual: false, status: StatusDocumento.ILEGIVEL }),
    ]);
    expect(JSON.stringify(cartao?.versoes)).not.toContain('storageKey');
  });

  it('explica o motivo de cada divergência: o gravado pela conferência ou um texto fiel ao resultado', async () => {
    const { empresa, documentos } = semearCadastro(unitOfWork);

    const base = {
      empresaId: empresa.id,
      documentoId: documentos[0].id,
      fonteReferencia: 'opencnpj',
      fonteDocumento: 'cartao_cnpj',
      valorReferencia: 'A',
      valorExtraido: 'B',
      confianca: 0.9,
      criadoEm: new Date(),
    };

    unitOfWork.conferencias.conferencias.push(
      {
        ...base,
        id: 'c1',
        campo: 'RAZAO_SOCIAL',
        resultado: ResultadoConferencia.PRECISA_REVISAO,
        detalhes: { motivo: 'Os nomes apresentam diferença e precisam de revisão.' },
      },
      {
        ...base,
        id: 'c2',
        campo: 'UF',
        resultado: ResultadoConferencia.DIVERGENTE,
        detalhes: null,
      },
    );

    const { campos } = (await buscar(empresa.id)).conferencia;

    expect(campos.find((c) => c.campo === 'RAZAO_SOCIAL')?.motivo).toBe(
      'Os nomes apresentam diferença e precisam de revisão.',
    );
    expect(campos.find((c) => c.campo === 'UF')?.motivo).toBe(
      'Os valores das duas fontes são diferentes.',
    );
    expect(campos.every((c) => c.motivo)).toBe(true);
  });

  it('audita o acesso à análise', async () => {
    const { empresa } = semearCadastro(unitOfWork);

    await buscar(empresa.id, 'admin-77');

    expect(unitOfWork.auditorias.auditorias).toEqual([
      expect.objectContaining({
        autorId: 'admin-77',
        acao: AuditAction.CADASTRO_ANALISE_ACESSADA,
        entidadeId: empresa.id,
        requestId: 'req-d',
      }),
    ]);
  });

  it('não devolve nada se a auditoria obrigatória falhar', async () => {
    const { empresa } = semearCadastro(unitOfWork);
    unitOfWork.auditorias.registrar = () => Promise.reject(new Error('sem auditoria'));

    await expect(buscar(empresa.id)).rejects.toThrow('sem auditoria');
  });

  it('responde que o cadastro não existe', async () => {
    await expect(buscar('nao-existe')).rejects.toBeInstanceOf(CadastroNaoEncontradoAdminError);
  });
});
