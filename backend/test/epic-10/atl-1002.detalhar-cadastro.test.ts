import 'reflect-metadata';

import { jest } from '@jest/globals';

import { BuscarDetalheCadastroService } from '../../src/application/auth/services/buscar-detalhe-cadastro.service';
import { AdminCadastrosController } from '../../src/presentation/admin/admin-cadastros.controller';
import { ListarCadastrosService } from '../../src/application/auth/services/listar-cadastros.service';
import { AprovarCadastroService } from '../../src/application/auth/services/aprovar-cadastro.service';

describe('ATL-1002 — Detalhar cadastro', () => {
    describe('controller', () => {
        let controller: AdminCadastrosController;

        let listarCadastrosServiceMock: {
            executar: jest.MockedFunction<
                ListarCadastrosService['executar']
            >;
        };

        let buscarDetalheCadastroServiceMock: {
            executar: jest.MockedFunction<
                BuscarDetalheCadastroService['executar']
            >;
        };

        beforeEach(() => {
            listarCadastrosServiceMock = {
                executar: jest.fn(),
            };

            buscarDetalheCadastroServiceMock = {
                executar: jest.fn(),
            };

            controller = new AdminCadastrosController(
                listarCadastrosServiceMock as unknown as ListarCadastrosService,
                buscarDetalheCadastroServiceMock as unknown as BuscarDetalheCadastroService,
                {
                    executar: jest.fn(),
                } as unknown as AprovarCadastroService,
            );
        });

        it('deve retornar o detalhe do cadastro pelo id', async () => {
            const resultado = {
                empresa: {
                    id: 'empresa-1',
                },
                consultaCnpj: null,
                documentos: [],
            };

            buscarDetalheCadastroServiceMock.executar.mockResolvedValue(
                resultado as never,
            );

            await expect(
                controller.detalhar('empresa-1'),
            ).resolves.toEqual(resultado);

            expect(
                buscarDetalheCadastroServiceMock.executar,
            ).toHaveBeenCalledWith('empresa-1');

            expect(
                buscarDetalheCadastroServiceMock.executar,
            ).toHaveBeenCalledTimes(1);
        });
    });
});