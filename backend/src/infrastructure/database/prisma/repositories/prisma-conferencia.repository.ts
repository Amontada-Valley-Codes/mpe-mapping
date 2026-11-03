import { Inject, Injectable } from '@nestjs/common';

import {
    ResultadoConferencia as PrismaResultadoConferencia,
} from '../../../../generated/prisma/client';

import {
    ResultadoConferencia,
} from '../../../../domain/enums';

import type { ConferenciaEntity } from '../../../../domain/entities/conferencia.entity';

import type { ConferenciaRepository } from '../../../../domain/repositories/conferencia.repository';

import { PrismaService } from '../prisma.service';
import type { PrismaDatabaseClient } from '../prisma-database-client';

@Injectable()
export class PrismaConferenciaRepository
    implements ConferenciaRepository {
    constructor(
        @Inject(PrismaService)
        private readonly prisma: PrismaDatabaseClient,
    ) { }

    async listarPorEmpresa(
        empresaId: string,
    ): Promise<ConferenciaEntity[]> {
        const conferencias = await this.prisma.conferencia.findMany({
            where: {
                empresaId,
            },
            orderBy: {
                criadoEm: 'asc',
            },
        });

        return conferencias.map((conferencia) => ({
            id: conferencia.id,
            empresaId: conferencia.empresaId,
            documentoId: conferencia.documentoId,

            campo: conferencia.campo,

            fonteReferencia: conferencia.fonteReferencia,
            fonteDocumento: conferencia.fonteDocumento,

            valorReferencia: conferencia.valorReferencia,
            valorExtraido: conferencia.valorExtraido,

            resultado:
                conferencia.resultado as ResultadoConferencia,

            confianca: conferencia.confianca,

            detalhes: conferencia.detalhes,

            criadoEm: conferencia.criadoEm,
        }));
    }
}