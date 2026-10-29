import { createWorker } from 'tesseract.js';

import { TesseractOcrProvider } from './tesseract-ocr.provider';

jest.mock('tesseract.js', () => ({
    createWorker: jest.fn(),
}));

describe('TesseractOcrProvider', () => {
    it('deve extrair texto em português e normalizar a confiança', async () => {
        const recognize = jest.fn().mockResolvedValue({
            data: {
                text: '  Documento de teste  ',
                confidence: 87,
            },
        });

        const terminate = jest.fn().mockResolvedValue(undefined);

        const worker = {
            recognize,
            terminate,
        };

        (createWorker as jest.Mock).mockResolvedValue(worker);

        const provider = new TesseractOcrProvider();

        const imagem = Buffer.from('imagem');

        const resultado = await provider.extrair(imagem);

        expect(createWorker).toHaveBeenCalledWith('por');
        expect(recognize).toHaveBeenCalledWith(imagem);
        expect(terminate).toHaveBeenCalled();

        expect(resultado).toEqual({
            texto: 'Documento de teste',
            confianca: 0.87,
        });
    });

    it('deve finalizar o worker quando ocorrer erro no OCR', async () => {
        const erro = new Error('Falha no OCR');

        const recognize = jest.fn().mockRejectedValue(erro);
        const terminate = jest.fn().mockResolvedValue(undefined);

        const worker = {
            recognize,
            terminate,
        };

        (createWorker as jest.Mock).mockResolvedValue(worker);

        const provider = new TesseractOcrProvider();

        await expect(
            provider.extrair(Buffer.from('imagem')),
        ).rejects.toThrow('Falha no OCR');

        expect(terminate).toHaveBeenCalled();
    });
});