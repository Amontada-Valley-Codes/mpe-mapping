import { Injectable } from '@nestjs/common';
import { createCanvas } from 'canvas';
import sharp from 'sharp';

export type PaginaRenderizadaResult = {
    numeroPagina: number;
    buffer: Buffer;
    largura: number;
    altura: number;
};

@Injectable()
export class DocumentoRenderizadorPdfService {
    async renderizar(
        buffer: Buffer,
        numeroPagina: number,
    ): Promise<PaginaRenderizadaResult> {
        const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');

        const task = pdfjsLib.getDocument({
            data: new Uint8Array(buffer),
            stopAtErrors: true,
        });

        const pdf = await task.promise;
        const page = await pdf.getPage(numeroPagina);

        const escala = 2;
        const viewport = page.getViewport({ scale: escala });

        const canvas = createCanvas(
            Math.ceil(viewport.width),
            Math.ceil(viewport.height),
        );

        const contexto = canvas.getContext('2d');

        await page.render({
            canvas: null,
            canvasContext: contexto as unknown as CanvasRenderingContext2D,
            viewport,
        }).promise;

        const imagemPng = canvas.toBuffer('image/png');

        const imagemProcessada = await sharp(imagemPng)
            .png()
            .toBuffer();

        return {
            numeroPagina,
            buffer: imagemProcessada,
            largura: canvas.width,
            altura: canvas.height,
        };
    }
}