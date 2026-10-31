import 'reflect-metadata';

import { jest } from '@jest/globals';

import { AprovarCadastroService } from '../../src/application/auth/services/aprovar-cadastro.service';
import { BuscarDetalheCadastroService } from '../../src/application/auth/services/buscar-detalhe-cadastro.service';
import { ListarCadastrosService } from '../../src/application/auth/services/listar-cadastros.service';
import { AdminCadastrosController } from '../../src/presentation/admin/admin-cadastros.controller';

describe('ATL-1005 — Aprovar cadastro', () => {
    describe('controller', () => {
        let controller: AdminCadastrosController;

        let aprovarCadastroServiceMock: {
            executar: jest.MockedFunction<
                AprovarCadastroService['executar']
            >;
        };

        beforeEach(() => {
            aprovarCadastroServiceMock = {
                executar: jest.fn(),
            };

            controller = new AdminCadastrosController(
                {
                    executar: jest.fn(),
                } as unknown as ListarCadastrosService,
                {
                    executar: jest.fn(),
                } as unknown as BuscarDetalheCadastroService,
                aprovarCadastroServiceMock as unknown as AprovarCadastroService,
            );
        });

        it('deve aprovar o cadastro usando o id da empresa e os dados do administrador', async () => {
            const resultado = {
                id: 'empresa-1',
                statusCadastro: 'APROVADO',
            };

            aprovarCadastroServiceMock.executar.mockResolvedValue(
                resultado as never,
            );

            const request = {
                user: {
                    id: 'admin-1',
                },
                id: 'request-123',
            } as never;

            await expect(
                controller.aprovar('empresa-1', request),
            ).resolves.toEqual(resultado);

            expect(
                aprovarCadastroServiceMock.executar,
            ).toHaveBeenCalledWith({
                empresaId: 'empresa-1',
                adminId: 'admin-1',
                requestId: 'request-123',
            });

            expect(
                aprovarCadastroServiceMock.executar,
            ).toHaveBeenCalledTimes(1);
        });
    });
});