import { StatusCadastro } from '../../../domain/enums';
import { criarEmpresa } from '../../../testing/builders/cadastro-admin.builder';
import type { PaginaCadastro } from '../../../domain/repositories/empresa.repository';
import { ListarCadastrosService } from './listar-cadastros.service';

describe('ListarCadastrosService', () => {
    it('deve listar cadastros usando os filtros informados', async () => {
        const empresa = criarEmpresa('usuario-1', StatusCadastro.EM_ANALISE);

        const pagina: PaginaCadastro = {
            itens: [empresa],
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

        const resultado = await service.executar(input);

        // Só o resumo sai: nada de usuarioId, limite diário ou coordenadas.
        expect(resultado).toEqual({
            ...pagina,
            itens: [
                {
                    empresaId: empresa.id,
                    cnpj: empresa.cnpj,
                    razaoSocial: empresa.razaoSocial,
                    nomeFantasia: empresa.nomeFantasia,
                    statusCadastro: StatusCadastro.EM_ANALISE,
                    municipio: empresa.municipio,
                    uf: empresa.uf,
                    solicitadoEm: empresa.criadoEm,
                },
            ],
        });

        expect(listarCadastros).toHaveBeenCalledWith(input);
        expect(unitOfWork.executar).toHaveBeenCalledTimes(1);
    });
});