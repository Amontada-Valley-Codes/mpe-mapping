import 'reflect-metadata';

import { jest } from '@jest/globals';

import { StatusCadastro } from '../../src/domain/enums';
import { ListarCadastrosService } from '../../src/application/auth/services/listar-cadastros.service';
import { BuscarDetalheCadastroService } from '../../src/application/auth/services/buscar-detalhe-cadastro.service';
import { AprovarCadastroService } from '../../src/application/auth/services/aprovar-cadastro.service';
import { AdminCadastrosController } from '../../src/presentation/admin/admin-cadastros.controller';

describe('ATL-1001 — Listar cadastros', () => {
    describe('controller', () => {
        let controller: AdminCadastrosController;

        let serviceMock: {
            executar: jest.MockedFunction<
                ListarCadastrosService['executar']
            >;
        };

        beforeEach(() => {
            serviceMock = {
                executar: jest.fn(),
            };

            controller = new AdminCadastrosController(
                serviceMock as unknown as ListarCadastrosService,
                {
                    executar: jest.fn(),
                } as unknown as BuscarDetalheCadastroService,
                {
                    executar: jest.fn(),
                } as unknown as AprovarCadastroService,
            );
        });

        it('deve listar cadastros usando os filtros informados', async () => {
            const resultado = {
                itens: [],
                pagina: 2,
                limite: 10,
                total: 25,
                totalPaginas: 3,
            };

            serviceMock.executar.mockResolvedValue(resultado);

            const dto = {
                pagina: 2,
                limite: 10,
                status: StatusCadastro.EM_ANALISE,
                busca: '12345678000199',
            };

            await expect(controller.listar(dto)).resolves.toEqual(resultado);

            expect(serviceMock.executar).toHaveBeenCalledWith(dto);
            expect(serviceMock.executar).toHaveBeenCalledTimes(1);
        });
    });
});