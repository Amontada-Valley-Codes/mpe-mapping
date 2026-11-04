import { createHash } from 'node:crypto';

import { describe, expect, it, jest } from '@jest/globals';

import {
    Perfil,
    StatusCadastro,
    StatusDocumento,
    StatusUsuario,
    TipoDocumento,
} from '../../../domain/enums';
import { FakeUnitOfWork } from '../../../testing/fakes/fake-unit-of-work';
import type { DocumentStoragePort } from '../ports/document-storage.port';
import { DocumentoHashService } from '../services/documento-hash.service';
import { EnviarDocumentoParaQuarentenaUseCase } from './enviar-documento-para-quarentena.use-case';
import { FakeDocumentScanner } from '../../../testing/fakes/fake-document-scanner';

describe('EnviarDocumentoParaQuarentenaUseCase', () => {
    function criarCenario(
        resultadoScan = { seguro: true },
    ) {
        const unitOfWork = new FakeUnitOfWork();

        const documentStorage: jest.Mocked<DocumentStoragePort> = {
            uploadPrivado: jest.fn(),
            uploadQuarentena: jest.fn(),
            promoverQuarentena: jest.fn(),
            gerarUrlAssinada: jest.fn(),
            baixar: jest.fn(),
        };

        const documentScanner = new FakeDocumentScanner(
            resultadoScan,
        );

        const documentoHashService = new DocumentoHashService();

        const useCase = new EnviarDocumentoParaQuarentenaUseCase(
            unitOfWork,
            documentStorage,
            documentScanner,
            documentoHashService,
        );

        return {
            unitOfWork,
            documentStorage,
            documentScanner,
            useCase,
        };
    }
    async function criarEmpresa(
        unitOfWork: FakeUnitOfWork,
        usuarioId = 'usuario-1',
    ) {
        const usuario = await unitOfWork.usuarios.criar({
            nome: 'Maria da Silva',
            email: `${usuarioId}@empresa.com`,
            emailNormalizado: `${usuarioId}@empresa.com`,
            senhaHash: 'hash',
            perfil: Perfil.MPE,
            status: StatusUsuario.ATIVO,
        });

        const empresa = await unitOfWork.empresas.criar({
            usuarioId: usuario.id,
            cnpj: '11222333000181',
            razaoSocial: 'Empresa Teste LTDA',
            nomeFantasia: 'Empresa Teste',
            situacaoCadastral: 'Ativa',
            cep: '60000000',
            logradouro: 'Rua Teste',
            numero: '100',
            bairro: 'Centro',
            municipio: 'Fortaleza',
            uf: 'CE',
            statusCadastro: StatusCadastro.RASCUNHO,
        });

        return {
            usuario,
            empresa,
        };
    }

    it('deve enviar o arquivo para a quarentena e validar o documento quando o scanner considerar o arquivo seguro', async () => {
        const { unitOfWork, documentStorage, useCase } =
            criarCenario();

        const { usuario, empresa } = await criarEmpresa(unitOfWork);

        documentStorage.uploadQuarentena.mockResolvedValue({
            storageKey: 'quarantine/arquivo-123',
        });

        const buffer = Buffer.from('conteudo do documento');

        const resultado = await useCase.execute({
            usuarioId: usuario.id,
            tipo: TipoDocumento.CARTAO_CNPJ,
            nomeOriginal: 'cartao-cnpj.pdf',
            mimeType: 'application/pdf',
            buffer,
        });

        expect(documentStorage.uploadQuarentena).toHaveBeenCalledWith({
            buffer,
            mimeType: 'application/pdf',
        });

        expect(documentStorage.promoverQuarentena).not.toHaveBeenCalled();

        expect(resultado).toEqual(
            expect.objectContaining({
                empresaId: empresa.id,
                tipo: TipoDocumento.CARTAO_CNPJ,
                storageKey: 'quarantine/arquivo-123',
                nomeOriginal: 'cartao-cnpj.pdf',
                mimeType: 'application/pdf',
                tamanhoBytes: buffer.length,
                sha256: expect.stringMatching(/^[0-9a-f]{64}$/),
                versao: 1,
                atual: true,
                status: StatusDocumento.VALIDADO,
            }),
        );
    });

    it('deve calcular e salvar o SHA-256 do arquivo', async () => {
        const { unitOfWork, documentStorage, useCase } =
            criarCenario();

        const { usuario } = await criarEmpresa(unitOfWork);

        documentStorage.uploadQuarentena.mockResolvedValue({
            storageKey: 'quarantine/arquivo-456',
        });

        const buffer = Buffer.from('arquivo para hash');

        const resultado = await useCase.execute({
            usuarioId: usuario.id,
            tipo: TipoDocumento.CARTAO_CNPJ,
            nomeOriginal: 'documento.pdf',
            mimeType: 'application/pdf',
            buffer,
        });

        const esperado = createHash('sha256')
            .update(buffer)
            .digest('hex');

        expect(resultado.sha256).toBe(esperado);
    });

    it('deve criar uma nova versão sem destruir a versão anterior', async () => {
        const { unitOfWork, documentStorage, useCase } =
            criarCenario();

        const { usuario } = await criarEmpresa(unitOfWork);

        documentStorage.uploadQuarentena
            .mockResolvedValueOnce({
                storageKey: 'quarantine/arquivo-v1',
            })
            .mockResolvedValueOnce({
                storageKey: 'quarantine/arquivo-v2',
            });

        const primeiraVersao = await useCase.execute({
            usuarioId: usuario.id,
            tipo: TipoDocumento.CARTAO_CNPJ,
            nomeOriginal: 'cartao-v1.pdf',
            mimeType: 'application/pdf',
            buffer: Buffer.from('documento versao 1'),
        });

        const segundaVersao = await useCase.execute({
            usuarioId: usuario.id,
            tipo: TipoDocumento.CARTAO_CNPJ,
            nomeOriginal: 'cartao-v2.pdf',
            mimeType: 'application/pdf',
            buffer: Buffer.from('documento versao 2'),
        });

        expect(primeiraVersao.versao).toBe(1);
        expect(primeiraVersao.atual).toBe(false);
        expect(primeiraVersao.substituidoEm).toBeInstanceOf(Date);

        expect(segundaVersao.versao).toBe(2);
        expect(segundaVersao.atual).toBe(true);
        expect(segundaVersao.substituidoEm).toBeNull();

        expect(
            await unitOfWork.documentos.buscarPorId(primeiraVersao.id),
        ).toEqual(
            expect.objectContaining({
                storageKey: 'quarantine/arquivo-v1',
                versao: 1,
                atual: false,
                substituidoEm: expect.any(Date),
            }),
        );

        expect(
            await unitOfWork.documentos.buscarPorId(segundaVersao.id),
        ).toEqual(
            expect.objectContaining({
                storageKey: 'quarantine/arquivo-v2',
                versao: 2,
                atual: true,
                substituidoEm: null,
            }),
        );
    });

    it('não deve promover o arquivo enquanto ele estiver em quarentena', async () => {
        const { unitOfWork, documentStorage, useCase } =
            criarCenario();

        const { usuario } = await criarEmpresa(unitOfWork);

        documentStorage.uploadQuarentena.mockResolvedValue({
            storageKey: 'quarantine/arquivo-789',
        });

        await useCase.execute({
            usuarioId: usuario.id,
            tipo: TipoDocumento.CARTAO_CNPJ,
            nomeOriginal: 'documento.pdf',
            mimeType: 'application/pdf',
            buffer: Buffer.from('arquivo suspeito'),
        });

        expect(documentStorage.promoverQuarentena).not.toHaveBeenCalled();
    });

    it('deve rejeitar quando o usuário não possui empresa', async () => {
        const { documentStorage, useCase } = criarCenario();

        await expect(
            useCase.execute({
                usuarioId: 'usuario-inexistente',
                tipo: TipoDocumento.CARTAO_CNPJ,
                nomeOriginal: 'documento.pdf',
                mimeType: 'application/pdf',
                buffer: Buffer.from('arquivo'),
            }),
        ).rejects.toThrow(
            'Empresa não encontrada para o usuário.',
        );

        expect(
            documentStorage.uploadQuarentena,
        ).not.toHaveBeenCalled();
    });

    it('não deve criar documento quando o upload para quarentena falha', async () => {
        const { unitOfWork, documentStorage, useCase } =
            criarCenario();

        const { usuario } = await criarEmpresa(unitOfWork);

        const falha = new Error('Falha no armazenamento');

        documentStorage.uploadQuarentena.mockRejectedValue(falha);

        await expect(
            useCase.execute({
                usuarioId: usuario.id,
                tipo: TipoDocumento.CARTAO_CNPJ,
                nomeOriginal: 'documento.pdf',
                mimeType: 'application/pdf',
                buffer: Buffer.from('arquivo'),
            }),
        ).rejects.toBe(falha);

        expect(unitOfWork.documentos.documentos).toHaveLength(0);
    });

    it('deve marcar o documento como VALIDADO quando o scanner considerar o arquivo seguro', async () => {
        const { unitOfWork, documentStorage, useCase } =
            criarCenario({
                seguro: true,
            });

        const { usuario } = await criarEmpresa(unitOfWork);

        documentStorage.uploadQuarentena.mockResolvedValue({
            storageKey: 'quarantine/arquivo-seguro',
        });

        const resultado = await useCase.execute({
            usuarioId: usuario.id,
            tipo: TipoDocumento.CARTAO_CNPJ,
            nomeOriginal: 'documento.pdf',
            mimeType: 'application/pdf',
            buffer: Buffer.from('arquivo seguro'),
        });

        expect(resultado.status).toBe(StatusDocumento.VALIDADO);
    });

    it('deve marcar o documento como REJEITADO quando o scanner considerar o arquivo suspeito', async () => {
        const { unitOfWork, documentStorage, useCase } =
            criarCenario({
                seguro: false,
            });

        const { usuario } = await criarEmpresa(unitOfWork);

        documentStorage.uploadQuarentena.mockResolvedValue({
            storageKey: 'quarantine/arquivo-suspeito',
        });

        const resultado = await useCase.execute({
            usuarioId: usuario.id,
            tipo: TipoDocumento.CARTAO_CNPJ,
            nomeOriginal: 'documento.pdf',
            mimeType: 'application/pdf',
            buffer: Buffer.from('arquivo suspeito'),
        });

        expect(resultado.status).toBe(StatusDocumento.REJEITADO);
    });

    it('não deve promover o arquivo quando o scanner considerar o arquivo suspeito', async () => {
        const { unitOfWork, useCase, documentStorage } = criarCenario({
            seguro: false,
        });

        const { usuario } = await criarEmpresa(unitOfWork);

        documentStorage.uploadQuarentena.mockResolvedValue({
            storageKey: 'quarantine/arquivo-suspeito',
        });

        await useCase.execute({
            usuarioId: usuario.id,
            tipo: TipoDocumento.CARTAO_CNPJ,
            nomeOriginal: 'documento.pdf',
            mimeType: 'application/pdf',
            buffer: Buffer.from('arquivo suspeito'),
        });

        expect(documentStorage.promoverQuarentena).not.toHaveBeenCalled();
    });
});