import { StatusCadastro } from '../../../domain/enums';
import type { PaginaCadastro } from '../../../domain/repositories/empresa.repository';
import { ListarCadastrosService } from './listar-cadastros.service';

describe('ListarCadastrosService', () => {
    it('deve listar cadastros usando os filtros informados', async () => {
        const pagina: PaginaCadastro = {
            itens: [],
            pagina: 2,
            limite: 10,
            total: 25,
            totalPaginas: 3,
        };

        const listarCadastros = jest.fn().mockResolvedValue(pagina);

        const unitOfWork = {
            executar: jest.fn(async (callback: any) =>
                callback({
                    empresas: {
                        listarCadastros,
                    },
                }),
            ),
        };

        const service = new ListarCadastrosService(unitOfWork as never);

        const input = {
            pagina: 2,
            limite: 10,
            status: StatusCadastro.EM_ANALISE,
            busca: '12345678000199',
        };

        await expect(service.executar(input)).resolves.toEqual(pagina);

        expect(listarCadastros).toHaveBeenCalledWith(input);
        expect(unitOfWork.executar).toHaveBeenCalledTimes(1);
    });
});