import type { EmpresaEntity } from '../../../domain/entities/empresa.entity';
import type { DocumentoEntity } from '../../../domain/entities/documento.entity';
import type { DadosCnpj } from '../../../domain/empresas/dados-cnpj';
import { RegistroNaoEncontradoError } from '../../../domain/errors/persistence.errors';
import type { UnitOfWork } from '../../../domain/repositories/unit-of-work';

export type DocumentoDetalheCadastro = Omit<DocumentoEntity, 'storageKey'>;

export type ConsultaCnpjDetalhe = {
    provedor: string;
    dadosNormalizados: DadosCnpj;
    respostaHash?: string | null;
    sucesso: boolean;
    erroCodigo?: string | null;
    consultadoEm?: Date;
};

export type DetalheCadastro = {
    empresa: EmpresaEntity;
    consultaCnpj: ConsultaCnpjDetalhe | null;
    documentos: DocumentoDetalheCadastro[];
};

export class BuscarDetalheCadastroService {
    constructor(private readonly unitOfWork: UnitOfWork) { }

    async executar(empresaId: string): Promise<DetalheCadastro> {
        return this.unitOfWork.executar(async (repositorios) => {
            const empresa = await repositorios.empresas.buscarPorId(empresaId);

            if (!empresa) {
                throw new RegistroNaoEncontradoError(
                    'Cadastro não encontrado.',
                );
            }

            const [documentos, consultaCnpj] = await Promise.all([
                repositorios.documentos.listarPorEmpresa(empresaId),
                repositorios.consultasCnpj.buscarUltimaPorEmpresa(empresaId),
            ]);

            const documentosSemStorageKey = documentos.map(
                ({ storageKey: _storageKey, ...documento }) => documento,
            );

            return {
                empresa,
                consultaCnpj: consultaCnpj
                    ? {
                        provedor: consultaCnpj.provedor,
                        dadosNormalizados:
                            consultaCnpj.dadosNormalizados as DadosCnpj,
                        respostaHash: consultaCnpj.respostaHash,
                        sucesso: consultaCnpj.sucesso,
                        erroCodigo: consultaCnpj.erroCodigo,
                        consultadoEm: consultaCnpj.consultadoEm,
                    }
                    : null,
                documentos: documentosSemStorageKey,
            };
        });
    }
}