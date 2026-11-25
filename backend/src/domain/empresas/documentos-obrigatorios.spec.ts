import { criarDocumento } from '../../testing/builders/cadastro-admin.builder';
import { StatusDocumento, TipoDocumento } from '../enums';
import {
  listarPendenciasDocumentos,
  TIPOS_DOCUMENTO_OBRIGATORIOS,
  todosOsTiposEnviados,
} from './documentos-obrigatorios';

const todos = () =>
  TIPOS_DOCUMENTO_OBRIGATORIOS.map((tipo) => criarDocumento('empresa-1', tipo));

describe('documentos obrigatórios', () => {
  it('só o cartão CNPJ é obrigatório', () => {
    expect(TIPOS_DOCUMENTO_OBRIGATORIOS).toEqual([TipoDocumento.CARTAO_CNPJ]);
  });

  it('sem pendências quando os obrigatórios estão lidos', () => {
    expect(listarPendenciasDocumentos(todos())).toEqual([]);
  });

  it('aponta tipos ausentes e documentos que não estão lidos', () => {
    const ilegivel = todos();
    ilegivel[0].status = StatusDocumento.ILEGIVEL;

    expect(listarPendenciasDocumentos(ilegivel)).toEqual([
      { tipo: TipoDocumento.CARTAO_CNPJ, situacao: StatusDocumento.ILEGIVEL },
    ]);
    // Um documento opcional não substitui o obrigatório.
    expect(
      listarPendenciasDocumentos([
        criarDocumento('empresa-1', TipoDocumento.CONTRATO_SOCIAL),
      ]),
    ).toEqual([{ tipo: TipoDocumento.CARTAO_CNPJ, situacao: 'AUSENTE' }]);
  });

  it('ignora versões que não são a atual', () => {
    const documentos = todos();
    documentos[0].atual = false;

    expect(listarPendenciasDocumentos(documentos)).toEqual([
      { tipo: TipoDocumento.CARTAO_CNPJ, situacao: 'AUSENTE' },
    ]);
    expect(todosOsTiposEnviados(documentos)).toBe(false);
    expect(todosOsTiposEnviados(todos())).toBe(true);
  });
});
