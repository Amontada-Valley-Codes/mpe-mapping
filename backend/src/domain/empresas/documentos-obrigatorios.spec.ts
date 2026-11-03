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
  it('são exatamente os quatro tipos do cadastro', () => {
    expect([...TIPOS_DOCUMENTO_OBRIGATORIOS].sort()).toEqual(
      Object.values(TipoDocumento).sort(),
    );
  });

  it('sem pendências quando os quatro estão lidos', () => {
    expect(listarPendenciasDocumentos(todos())).toEqual([]);
  });

  it('aponta tipos ausentes e documentos que não estão lidos', () => {
    const documentos = todos().slice(0, 3);
    documentos[1].status = StatusDocumento.ILEGIVEL;

    expect(listarPendenciasDocumentos(documentos)).toEqual([
      { tipo: TipoDocumento.CONTRATO_SOCIAL, situacao: StatusDocumento.ILEGIVEL },
      { tipo: TipoDocumento.DOCUMENTO_SOCIO, situacao: 'AUSENTE' },
    ]);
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
