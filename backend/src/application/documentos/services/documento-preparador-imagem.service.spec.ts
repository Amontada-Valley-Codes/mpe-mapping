import {
    beforeEach,
    describe,
    expect,
    it,
    jest,
} from '@jest/globals';

import { DocumentoPreparadorImagemService } from './documento-preparador-imagem.service';

const mockToBuffer = jest.fn<
    () => Promise<Buffer>
>();

jest.mock('sharp', () => ({
    __esModule: true,
    default: jest.fn(),
}));

describe('DocumentoPreparadorImagemService', () => {
    beforeEach(() => {
        mockToBuffer.mockClear();
    });

    it('deve corrigir orientação, ajustar contraste e retornar PNG', async () => {
        const sharpMock = (await import('sharp')).default as unknown as jest.Mock;

        const rotate = jest.fn().mockReturnThis();
        const linear = jest.fn().mockReturnThis();
        const png = jest.fn().mockReturnThis();

        sharpMock.mockImplementation(() => ({
            rotate,
            linear,
            png,
            toBuffer: mockToBuffer,
        }));

        mockToBuffer.mockResolvedValue(Buffer.from('imagem-preparada'));

        const service = new DocumentoPreparadorImagemService();

        const resultado = await service.preparar(
            Buffer.from('imagem-original'),
        );

        expect(resultado).toEqual(Buffer.from('imagem-preparada'));

        expect(sharpMock).toHaveBeenCalledWith(
            Buffer.from('imagem-original'),
        );

        expect(rotate).toHaveBeenCalledTimes(1);

        expect(linear).toHaveBeenCalledWith(1.1, -10);

        expect(png).toHaveBeenCalledTimes(1);

        expect(mockToBuffer).toHaveBeenCalledTimes(1);
    });

    it('deve preparar uma imagem com baixa qualidade sem interromper o processamento', async () => {
        const sharpMock = (await import('sharp')).default as unknown as jest.Mock;

        const rotate = jest.fn().mockReturnThis();
        const linear = jest.fn().mockReturnThis();
        const png = jest.fn().mockReturnThis();

        sharpMock.mockImplementation(() => ({
            rotate,
            linear,
            png,
            toBuffer: mockToBuffer,
        }));

        mockToBuffer.mockResolvedValue(Buffer.from('imagem-preparada'));

        const service = new DocumentoPreparadorImagemService();

        const resultado = await service.preparar(
            Buffer.from('imagem-borrada'),
        );

        expect(resultado).toEqual(Buffer.from('imagem-preparada'));

        expect(sharpMock).toHaveBeenCalledWith(
            Buffer.from('imagem-borrada'),
        );

        expect(rotate).toHaveBeenCalledTimes(1);
        expect(linear).toHaveBeenCalledWith(1.1, -10);
        expect(png).toHaveBeenCalledTimes(1);
        expect(mockToBuffer).toHaveBeenCalledTimes(1);
    });
});