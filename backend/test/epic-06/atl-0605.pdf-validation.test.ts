import { PDFDocument } from 'pdf-lib';

import { DocumentoPdfService } from '../../src/application/documentos/services/documento-pdf.service';

describe('ATL-0605 — Validação de PDF', () => {
    let service: DocumentoPdfService;

    beforeEach(() => {
        service = new DocumentoPdfService();
    });

    it('deve aceitar um PDF válido e informar a quantidade de páginas', async () => {
        const pdf = await PDFDocument.create();

        pdf.addPage();

        const buffer = Buffer.from(await pdf.save());

        await expect(service.validar(buffer)).resolves.toBe(1);
    });

    it('deve informar corretamente múltiplas páginas', async () => {
        const pdf = await PDFDocument.create();

        pdf.addPage();
        pdf.addPage();
        pdf.addPage();

        const buffer = Buffer.from(await pdf.save());

        await expect(service.validar(buffer)).resolves.toBe(3);
    });

    it('deve rejeitar conteúdo que não é um PDF válido', async () => {
        const buffer = Buffer.from('isto não é um pdf', 'utf8');

        await expect(service.validar(buffer)).rejects.toThrow(
            'PDF inválido, corrompido ou protegido por senha.',
        );
    });

    it('deve rejeitar um PDF corrompido', async () => {
        const pdf = await PDFDocument.create();

        pdf.addPage();

        const buffer = Buffer.from(await pdf.save());

        const pdfCorrompido = Buffer.from(buffer.subarray(0, 50));

        await expect(service.validar(pdfCorrompido)).rejects.toThrow(
            'PDF inválido, corrompido ou protegido por senha.',
        );
    });

    it('deve rejeitar um PDF que excede o limite de páginas', async () => {
        const pdf = await PDFDocument.create();

        for (let pagina = 0; pagina < 101; pagina += 1) {
            pdf.addPage();
        }

        const buffer = Buffer.from(await pdf.save());

        await expect(service.validar(buffer)).rejects.toThrow(
            'PDF excede o limite de 100 páginas.',
        );
    });
});