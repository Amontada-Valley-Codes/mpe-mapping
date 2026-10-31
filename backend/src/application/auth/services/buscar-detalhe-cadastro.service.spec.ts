import {
    StatusCadastro,
    StatusDocumento,
    TipoDocumento,
} from '../../../domain/enums';
import { FakeUnitOfWork } from '../../../testing/fakes/fake-unit-of-work';
import { BuscarDetalheCadastroService } from './buscar-detalhe-cadastro.service';
import { ResultadoConferencia } from '../../../domain/enums';

describe('BuscarDetalheCadastroService', () => {
    it('deve retornar empresa, documentos e última consulta CNPJ sem expor storageKey', async () => {
        const unitOfWork = new FakeUnitOfWork();

        unitOfWork.empresas.empresas.push({
            id: 'empresa-1',
            usuarioId: 'usuario-1',
            cnpj: '12345678000199',
            razaoSocial: 'Empresa Teste LTDA',
            nomeFantasia: 'Empresa Teste',
            estadoAcesso: 'PENDENTE',
            limiteDiario: 0,
            situacaoCadastral: 'ATIVA',
            cnaeSelecionado: null,
            statusCadastro: StatusCadastro.EM_ANALISE,
            cep: '60000000',
            logradouro: 'Rua Teste',
            numero: '100',
            complemento: null,
            bairro: 'Centro',
            municipio: 'Fortaleza',
            codigoMunicipio: '2304400',
            uf: 'CE',
            latitude: null,
            longitude: null,
            criadoEm: new Date('2026-10-01T10:00:00Z'),
            atualizadoEm: new Date('2026-10-01T10:00:00Z'),
            inativadoEm: null,
        });

        unitOfWork.documentos.documentos.push({
            id: 'documento-1',
            empresaId: 'empresa-1',
            tipo: TipoDocumento.CARTAO_CNPJ,
            versao: 1,
            atual: true,
            storageKey: 'privado/empresa-1/documento-1.pdf',
            nomeOriginal: 'cartao-cnpj.pdf',
            mimeType: 'application/pdf',
            tamanhoBytes: 1024,
            sha256: 'a'.repeat(64),
            status: StatusDocumento.VALIDADO,
            criadoEm: new Date('2026-10-01T10:00:00Z'),
            atualizadoEm: new Date('2026-10-01T10:00:00Z'),
            substituidoEm: null,
        });

        await unitOfWork.consultasCnpj.registrar({
            empresaId: 'empresa-1',
            provedor: 'OPENCNPJ',
            dadosNormalizados: {
                cnpj: '12345678000199',
                razaoSocial: 'Empresa Teste LTDA',
                nomeFantasia: 'Empresa Teste',
                situacaoCadastral: 'ATIVA',
                consultadoEm: '2026-10-01T09:00:00.000Z',
            },
            respostaHash: 'b'.repeat(64),
            sucesso: true,
            consultadoEm: new Date('2026-10-01T09:00:00Z'),
        });

        const service = new BuscarDetalheCadastroService(unitOfWork);

        const resultado = await service.executar('empresa-1');

        expect(resultado.empresa.id).toBe('empresa-1');
        expect(resultado.consultaCnpj?.provedor).toBe('OPENCNPJ');
        expect(resultado.consultaCnpj?.dadosNormalizados).toEqual(
            expect.objectContaining({
                cnpj: '12345678000199',
                razaoSocial: 'Empresa Teste LTDA',
            }),
        );

        expect(resultado.documentos).toHaveLength(1);
        expect(resultado.documentos[0]).not.toHaveProperty('storageKey');
        expect(resultado.documentos[0]).toEqual(
            expect.objectContaining({
                id: 'documento-1',
                tipo: 'CARTAO_CNPJ',
                versao: 1,
                atual: true,
                nomeOriginal: 'cartao-cnpj.pdf',
            }),
        );
    });

    it('deve retornar relatório vazio quando não houver conferências', async () => {
        const unitOfWork = new FakeUnitOfWork();

        unitOfWork.empresas.empresas.push({
            id: 'empresa-1',
            usuarioId: 'usuario-1',
            cnpj: '12345678000199',
            razaoSocial: 'Empresa Teste LTDA',
            nomeFantasia: 'Empresa Teste',
            estadoAcesso: 'PENDENTE',
            limiteDiario: 0,
            situacaoCadastral: 'ATIVA',
            cnaeSelecionado: null,
            statusCadastro: StatusCadastro.EM_ANALISE,
            cep: '60000000',
            logradouro: 'Rua Teste',
            numero: '100',
            complemento: null,
            bairro: 'Centro',
            municipio: 'Fortaleza',
            codigoMunicipio: '2304400',
            uf: 'CE',
            latitude: null,
            longitude: null,
            criadoEm: new Date('2026-10-01T10:00:00Z'),
            atualizadoEm: new Date('2026-10-01T10:00:00Z'),
            inativadoEm: null,
        });

        const service = new BuscarDetalheCadastroService(unitOfWork);

        const resultado = await service.executar('empresa-1');

        expect(resultado.conferencia).toEqual({
            empresaId: 'empresa-1',
            resumo: {
                compativeis: 0,
                divergentes: 0,
                naoEncontrados: 0,
                ilegiveis: 0,
                precisamRevisao: 0,
            },
            campos: [],
        });
    });

    it('deve incluir as divergências no relatório de conferência', async () => {
        const unitOfWork = new FakeUnitOfWork();

        unitOfWork.empresas.empresas.push({
            id: 'empresa-1',
            usuarioId: 'usuario-1',
            cnpj: '12345678000199',
            razaoSocial: 'Empresa Teste LTDA',
            nomeFantasia: 'Empresa Teste',
            estadoAcesso: 'PENDENTE',
            limiteDiario: 0,
            situacaoCadastral: 'ATIVA',
            cnaeSelecionado: null,
            statusCadastro: StatusCadastro.EM_ANALISE,
            cep: '60000000',
            logradouro: 'Rua Teste',
            numero: '100',
            complemento: null,
            bairro: 'Centro',
            municipio: 'Fortaleza',
            codigoMunicipio: '2304400',
            uf: 'CE',
            latitude: null,
            longitude: null,
            criadoEm: new Date('2026-10-01T10:00:00Z'),
            atualizadoEm: new Date('2026-10-01T10:00:00Z'),
            inativadoEm: null,
        });

        unitOfWork.conferencias.conferencias.push({
            id: 'conferencia-1',
            empresaId: 'empresa-1',
            documentoId: 'documento-1',
            campo: 'RAZAO_SOCIAL',
            fonteReferencia: 'OPENCNPJ',
            fonteDocumento: 'CONTRATO_SOCIAL',
            valorReferencia: 'Empresa Teste LTDA',
            valorExtraido: 'Empresa Diferente LTDA',
            resultado: ResultadoConferencia.DIVERGENTE,
            confianca: 0.95,
            detalhes: null,
            criadoEm: new Date('2026-10-01T11:00:00Z'),
        });

        const service = new BuscarDetalheCadastroService(unitOfWork);

        const resultado = await service.executar('empresa-1');

        expect(resultado.conferencia).toEqual({
            empresaId: 'empresa-1',
            resumo: {
                compativeis: 0,
                divergentes: 1,
                naoEncontrados: 0,
                ilegiveis: 0,
                precisamRevisao: 0,
            },
            campos: [
                expect.objectContaining({
                    campo: 'RAZAO_SOCIAL',
                    fonteReferencia: 'OPENCNPJ',
                    fonteDocumento: 'CONTRATO_SOCIAL',
                    valorReferencia: 'Empresa Teste LTDA',
                    valorExtraido: 'Empresa Diferente LTDA',
                    resultado: ResultadoConferencia.DIVERGENTE,
                    confianca: 0.95,
                }),
            ],
        });
    });

    it('deve retornar erro quando o cadastro não existe', async () => {
        const unitOfWork = new FakeUnitOfWork();
        const service = new BuscarDetalheCadastroService(unitOfWork);

        await expect(
            service.executar('empresa-inexistente'),
        ).rejects.toThrow('Cadastro não encontrado.');
    });
});