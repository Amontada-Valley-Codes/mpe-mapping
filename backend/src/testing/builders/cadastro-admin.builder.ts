import type { DocumentoEntity } from '../../domain/entities/documento.entity';
import type { EmpresaEntity } from '../../domain/entities/empresa.entity';
import type { UsuarioEntity } from '../../domain/entities/usuario.entity';
import { TIPOS_DOCUMENTO_OBRIGATORIOS } from '../../domain/empresas/documentos-obrigatorios';
import {
  EstadoAcesso,
  Perfil,
  StatusCadastro,
  StatusDocumento,
  StatusUsuario,
  type TipoDocumento,
} from '../../domain/enums';
import { FakeUnitOfWork } from '../fakes/fake-unit-of-work';

let sequencia = 0;

function proximoId(prefixo: string): string {
  sequencia += 1;

  return `${prefixo}-${sequencia}`;
}

export function criarUsuario(
  perfil: Perfil,
  status: StatusUsuario = StatusUsuario.ATIVO,
  sobrescrever: Partial<UsuarioEntity> = {},
): UsuarioEntity {
  const id = proximoId(`usuario-${perfil.toLowerCase()}`);
  const agora = new Date('2026-10-01T10:00:00Z');

  return {
    id,
    nome: `Pessoa ${id}`,
    email: `${id}@exemplo.com.br`,
    emailNormalizado: `${id}@exemplo.com.br`,
    perfil,
    status,
    primeiroAcessoPendente: false,
    criadoEm: agora,
    atualizadoEm: agora,
    inativadoEm: null,
    ...sobrescrever,
  };
}

export function criarEmpresa(
  usuarioId: string,
  statusCadastro: StatusCadastro,
  sobrescrever: Partial<EmpresaEntity> = {},
): EmpresaEntity {
  const id = proximoId('empresa');
  const agora = new Date('2026-10-02T10:00:00Z');

  return {
    id,
    usuarioId,
    cnpj: String(10_000_000_000_000 + sequencia),
    razaoSocial: 'Empresa Teste LTDA',
    nomeFantasia: 'Empresa Teste',
    estadoAcesso: EstadoAcesso.PENDENTE,
    limiteDiario: 0,
    situacaoCadastral: 'ATIVA',
    cnaeSelecionado: null,
    statusCadastro,
    cep: '60000000',
    logradouro: 'Rua Teste',
    numero: '100',
    complemento: null,
    bairro: 'Centro',
    municipio: 'Fortaleza',
    codigoMunicipio: '2304400',
    uf: 'CE',
    latitude: null,
    longitude: null,
    criadoEm: agora,
    atualizadoEm: agora,
    inativadoEm: null,
    ...sobrescrever,
  };
}

export function criarDocumento(
  empresaId: string,
  tipo: TipoDocumento,
  sobrescrever: Partial<DocumentoEntity> = {},
): DocumentoEntity {
  const id = proximoId('documento');
  const agora = new Date('2026-10-03T10:00:00Z');

  return {
    id,
    empresaId,
    tipo,
    versao: 1,
    atual: true,
    storageKey: `privado/${empresaId}/${id}.pdf`,
    nomeOriginal: `${tipo.toLowerCase()}.pdf`,
    mimeType: 'application/pdf',
    tamanhoBytes: 2048,
    sha256: 'a'.repeat(64),
    status: StatusDocumento.LIDO,
    criadoEm: agora,
    atualizadoEm: agora,
    substituidoEm: null,
    ...sobrescrever,
  };
}

export type CenarioCadastro = {
  admin: UsuarioEntity;
  usuarioMpe: UsuarioEntity;
  empresa: EmpresaEntity;
  documentos: DocumentoEntity[];
};

/**
 * Cria no FakeUnitOfWork um MPE com cadastro, os quatro documentos atuais
 * (por padrão LIDOS) e um ADMIN.
 */
export function semearCadastro(
  unitOfWork: FakeUnitOfWork,
  opcoes: {
    statusCadastro?: StatusCadastro;
    statusUsuario?: StatusUsuario;
    statusDocumentos?: StatusDocumento;
    tiposPresentes?: readonly TipoDocumento[];
  } = {},
): CenarioCadastro {
  const admin = criarUsuario(Perfil.ADMIN);
  const usuarioMpe = criarUsuario(
    Perfil.MPE,
    opcoes.statusUsuario ?? StatusUsuario.PENDENTE,
  );
  const empresa = criarEmpresa(
    usuarioMpe.id,
    opcoes.statusCadastro ?? StatusCadastro.EM_ANALISE,
  );

  const documentos = (opcoes.tiposPresentes ?? TIPOS_DOCUMENTO_OBRIGATORIOS).map(
    (tipo) =>
      criarDocumento(empresa.id, tipo, {
        status: opcoes.statusDocumentos ?? StatusDocumento.LIDO,
      }),
  );

  unitOfWork.usuarios.usuarios.push(admin, usuarioMpe);
  unitOfWork.empresas.empresas.push(empresa);
  unitOfWork.documentos.documentos.push(...documentos);

  return { admin, usuarioMpe, empresa, documentos };
}
