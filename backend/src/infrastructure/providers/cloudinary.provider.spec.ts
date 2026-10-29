import { v2 as cloudinary } from 'cloudinary';

import { CloudinaryProvider } from './cloudinary.provider';

jest.mock('cloudinary', () => ({
    v2: {
        config: jest.fn(),
        uploader: {
            upload_stream: jest.fn(),
            rename: jest.fn(),
        },
        utils: {
            private_download_url: jest.fn(),
        },
    },
}));

describe('CloudinaryProvider', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('deve enviar arquivo para a quarentena como recurso autenticado', async () => {
        const uploadStream = {
            end: jest.fn(),
        };

        jest
            .mocked(cloudinary.uploader.upload_stream)
            .mockImplementation((...args: any[]) => {
                const options = args[0];
                const callback = args[args.length - 1];

                expect(options).toEqual(
                    expect.objectContaining({
                        resource_type: 'raw',
                        type: 'authenticated',
                    }),
                );

                expect(options.public_id).toMatch(/^quarantine\//);

                callback(null, {
                    public_id: options.public_id,
                });

                return uploadStream as never;
            });

        const provider = new CloudinaryProvider(
            'cloud-name',
            'api-key',
            'api-secret',
        );

        const resultado = await provider.uploadQuarentena({
            buffer: Buffer.from('arquivo de teste'),
            mimeType: 'application/pdf',
        });

        expect(resultado.storageKey).toMatch(/^quarantine\//);

        expect(uploadStream.end).toHaveBeenCalledWith(
            Buffer.from('arquivo de teste'),
        );
    });

    it('deve rejeitar quando o Cloudinary falhar no upload da quarentena', async () => {
        const uploadStream = {
            end: jest.fn(),
        };

        jest
            .mocked(cloudinary.uploader.upload_stream)
            .mockImplementation((...args: any[]) => {
                const callback = args[args.length - 1];

                callback(
                    new Error('Falha simulada no Cloudinary'),
                    undefined,
                );

                return uploadStream as never;
            });

        const provider = new CloudinaryProvider(
            'cloud-name',
            'api-key',
            'api-secret',
        );

        await expect(
            provider.uploadQuarentena({
                buffer: Buffer.from('arquivo de teste'),
                mimeType: 'application/pdf',
            }),
        ).rejects.toThrow('Falha simulada no Cloudinary');
    });

    it('deve promover um arquivo da quarentena para o armazenamento definitivo', async () => {
        const renameMock = jest
            .mocked(cloudinary.uploader.rename)
            .mockImplementation((...args: any[]) => {
                const sourcePublicId = args[0];
                const targetPublicId = args[1];
                const callback = args[args.length - 1];

                expect(sourcePublicId).toMatch(/^quarantine\//);
                expect(targetPublicId).toMatch(/^documents\//);

                callback(undefined, {
                    public_id: targetPublicId,
                });

                return Promise.resolve({});
            });

        const provider = new CloudinaryProvider(
            'cloud-name',
            'api-key',
            'api-secret',
        );

        await expect(
            provider.promoverQuarentena({
                storageKey: 'quarantine/arquivo-123',
                destinoStorageKey: 'documents/empresa-123/CARTAO_CNPJ/v1',
            }),
        ).resolves.toBeUndefined();

        expect(renameMock).toHaveBeenCalledTimes(1);
    });

    it('deve gerar URL assinada para arquivo PDF autenticado', async () => {
        const privateDownloadUrlMock = jest
            .mocked(cloudinary.utils.private_download_url)
            .mockReturnValue('https://cloudinary.test/documento-assinado');

        const provider = new CloudinaryProvider(
            'cloud-name',
            'api-key',
            'api-secret',
        );

        const antes = Math.floor(Date.now() / 1000);

        const resultado = await provider.gerarUrlAssinada({
            storageKey: 'documents/empresa-123/CARTAO_CNPJ/v1',
            mimeType: 'application/pdf',
            expiresInSeconds: 120,
        });

        const depois = Math.floor(Date.now() / 1000);

        expect(resultado).toEqual({
            url: 'https://cloudinary.test/documento-assinado',
        });

        expect(privateDownloadUrlMock).toHaveBeenCalledWith(
            'documents/empresa-123/CARTAO_CNPJ/v1',
            'pdf',
            expect.objectContaining({
                resource_type: 'raw',
                type: 'authenticated',
                expires_at: expect.any(Number),
            }),
        );

        const options = privateDownloadUrlMock.mock.calls[0][2];

        expect(options?.expires_at).toBeGreaterThanOrEqual(antes + 120);
        expect(options?.expires_at).toBeLessThanOrEqual(depois + 120);
    });

    it('deve rejeitar MIME não suportado para URL assinada', async () => {
        const provider = new CloudinaryProvider(
            'cloud-name',
            'api-key',
            'api-secret',
        );

        await expect(
            provider.gerarUrlAssinada({
                storageKey: 'documents/empresa-123/documento',
                mimeType: 'application/zip',
                expiresInSeconds: 120,
            }),
        ).rejects.toThrow(
            'MIME type não suportado para URL assinada: application/zip',
        );

        expect(cloudinary.utils.private_download_url).not.toHaveBeenCalled();
    });
});