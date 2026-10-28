import { describe, expect, it } from '@jest/globals';

import { DocumentoFileTypeService } from '../../src/application/documentos/services/documento-file-type.service';

describe('ATL-0604 — Detecção de tipo binário', () => {
    const service = new DocumentoFileTypeService();

    it('deve identificar um PDF pelo conteúdo binário', async () => {
        const pdf = Buffer.from(
            '%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF',
            'utf8',
        );

        await expect(service.detectar(pdf)).resolves.toBe(
            'application/pdf',
        );
    });

    it('deve identificar um PNG pelo conteúdo binário', async () => {
        const png = Buffer.from(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
            'base64',
        );

        await expect(service.detectar(png)).resolves.toBe('image/png');
    });

    it('deve identificar um JPEG pelo conteúdo binário', async () => {
        const jpeg = Buffer.from([
            0xff,
            0xd8,
            0xff,
            0xe0,
            0x00,
            0x10,
            0x4a,
            0x46,
            0x49,
            0x46,
            0x00,
            0x01,
        ]);

        await expect(service.detectar(jpeg)).resolves.toBe('image/jpeg');
    });

    it('deve rejeitar conteúdo que não corresponde a um tipo permitido', async () => {
        const falsoPdf = Buffer.from(
            'isto nao e um pdf de verdade',
            'utf8',
        );

        await expect(
            service.validar(Buffer.from('conteudo-invalido'), 'documento.pdf'),
        ).rejects.toThrow(
            'Tipo de arquivo não permitido.',
        );
    });

    it('deve aceitar um PDF verdadeiro', async () => {
        const pdf = Buffer.from(
            '%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF',
            'utf8',
        );

        await expect(
            service.validar(pdf, 'documento.pdf'),
        ).resolves.toBe('application/pdf');
    });

    it('deve rejeitar um PNG com extensão PDF', async () => {
        const png = Buffer.from(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
            'base64',
        );

        await expect(
            service.validar(png, 'documento.pdf'),
        ).rejects.toThrow(
            'Tipo de arquivo não corresponde à extensão.',
        );
    });
});