import type { EmpresaEntity } from '../../../domain/entities/empresa.entity';
import type { DocumentoEntity } from '../../../domain/entities/documento.entity';
import type { DadosCnpj } from '../../../domain/empresas/dados-cnpj';
import {
    gerarRelatorioConferencia,
    type ConferenciaRelatorioItem,
    type RelatorioConferencia,
} from '../../../domain/conferencia/relatorio-conferencia';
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
    conferencia: RelatorioConferencia;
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

            const [documentos, consultaCnpj, conferencias] = await Promise.all([
                repositorios.documentos.listarPorEmpresa(empresaId),
                repositorios.consultasCnpj.buscarUltimaPorEmpresa(empresaId),
                repositorios.conferencias.listarPorEmpresa(empresaId),
            ]);

            const documentosSemStorageKey = documentos.map(
                ({ storageKey: _storageKey, ...documento }) => documento,
            );

            const camposConferencia: ConferenciaRelatorioItem[] =
                conferencias.map((conferencia) => ({
                    campo: conferencia.campo,
                    fonteReferencia: conferencia.fonteReferencia,
                    fonteDocumento: conferencia.fonteDocumento,
                    valorReferencia:
                        conferencia.valorReferencia ?? undefined,
                    valorExtraido: conferencia.valorExtraido ?? undefined,
                    resultado: conferencia.resultado,
                    confianca: conferencia.confianca ?? undefined,
                }));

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
                conferencia: gerarRelatorioConferencia(
                    empresaId,
                    camposConferencia,
                ),
            };
        });
    }
}