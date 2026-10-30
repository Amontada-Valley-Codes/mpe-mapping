import { StatusDocumento, TipoDocumento } from '../../domain/enums';

import type { DocumentoEntity } from '../../domain/entities/documento.entity';

import type {
  CriarDocumentoInput,
  DocumentoRepository,
} from '../../domain/repositories/documento.repository';

export class FakeDocumentoRepository implements DocumentoRepository {
  public documentos: DocumentoEntity[] = [];

  async buscarPorId(id: string): Promise<DocumentoEntity | null> {
    return this.documentos.find((documento) => documento.id === id) ?? null;
  }

  async buscarAtualPorTipo(
    empresaId: string,
    tipo: TipoDocumento,
  ): Promise<DocumentoEntity | null> {
    return (
      this.documentos.find(
        (documento) =>
          documento.empresaId === empresaId &&
          documento.tipo === tipo &&
          documento.atual,
      ) ?? null
    );
  }

  async listarPorEmpresa(empresaId: string): Promise<DocumentoEntity[]> {
    return this.documentos.filter(
      (documento) => documento.empresaId === empresaId,
    );
  }

  async criar(input: CriarDocumentoInput): Promise<DocumentoEntity> {
    const agora = new Date();

    const documento: DocumentoEntity = {
      id: crypto.randomUUID(),

      empresaId: input.empresaId,

      tipo: input.tipo,

      versao: input.versao ?? 1,
      atual: input.atual ?? true,

      storageKey: input.storageKey,
      nomeOriginal: input.nomeOriginal,
      mimeType: input.mimeType,
      tamanhoBytes: input.tamanhoBytes,
      sha256: input.sha256,

      status: StatusDocumento.RECEBIDO,
      
      criadoEm: agora,
      atualizadoEm: agora,
      substituidoEm: null,
    };

    this.documentos.push(documento);

    return documento;
  }

  async atualizarStatus(
    id: string,
    status: StatusDocumento,
  ): Promise<DocumentoEntity> {
    const documento = await this.buscarPorId(id);

    if (!documento) {
      throw new Error('Documento não encontrado no FakeDocumentoRepository.');
    }

    documento.status = status;
    documento.atualizadoEm = new Date();

    return documento;
  }

  async transicionarStatus(input: {
    id: string;
    versao: number;
    de: readonly StatusDocumento[];
    para: StatusDocumento;
  }): Promise<boolean> {
    const documento = await this.buscarPorId(input.id);

    if (
      !documento ||
      documento.versao !== input.versao ||
      !documento.atual ||
      !input.de.includes(documento.status)
    ) {
      return false;
    }

    documento.status = input.para;
    documento.atualizadoEm = new Date();

    return true;
  }

  async atualizarStorageKey(id: string, storageKey: string): Promise<void> {
    const documento = await this.buscarPorId(id);

    if (!documento) {
      throw new Error('Documento não encontrado no FakeDocumentoRepository.');
    }

    documento.storageKey = storageKey;
  }

  async marcarComoNaoAtual(id: string): Promise<void> {
    const documento = await this.buscarPorId(id);

    if (!documento) {
      throw new Error('Documento não encontrado no FakeDocumentoRepository.');
    }

    documento.atual = false;
    documento.substituidoEm = new Date();
    documento.atualizadoEm = new Date();
  }
}
