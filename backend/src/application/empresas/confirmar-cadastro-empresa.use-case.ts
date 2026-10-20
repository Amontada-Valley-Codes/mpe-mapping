import { ConflictException } from '@nestjs/common';
import { isValidCnpj } from '../../domain/empresas/cnpj';
import type {
  CriarEmpresaInput,
  EmpresaRepository,
} from '../../domain/repositories/empresa.repository';
import { BadRequestException } from '@nestjs/common';
import { CnpjInvalidError } from './errors/cnpj-invalid.error';
import { CnpjAlreadyRegisteredError } from './errors/cnpj-already-registered.error';

export type ConfirmarCadastroEmpresaInput = Omit<
  CriarEmpresaInput,
  'usuarioId' | 'cnpj'
> & {
  usuarioId: string;
  cnpj: string;
};

export class ConfirmarCadastroEmpresaUseCase {
  constructor(private readonly empresaRepository: EmpresaRepository) {}

  async execute(input: ConfirmarCadastroEmpresaInput) {
    const cnpj = input.cnpj.replace(/\D/g, '');

    if (!isValidCnpj(cnpj)) {
      throw new CnpjInvalidError();
    }

    const razaoSocial = input.razaoSocial?.trim();

    if (!razaoSocial) {
      throw new BadRequestException('A razão social é obrigatória.');
    }

    if (razaoSocial.length > 255) {
      throw new BadRequestException(
        'A razão social deve ter no máximo 255 caracteres.',
      );
    }

    if (!razaoSocial) {
      throw new Error('A razão social é obrigatória.');
    }

    const empresaExistente = await this.empresaRepository.buscarPorCnpj(cnpj);

    if (empresaExistente) {
      throw new CnpjAlreadyRegisteredError();
    }

    const empresaDoUsuario = await this.empresaRepository.buscarPorUsuarioId(
      input.usuarioId,
    );

    if (empresaDoUsuario) {
      throw new ConflictException(
        'Este usuário já possui uma empresa cadastrada.',
      );
    }

    return this.empresaRepository.criar({
      usuarioId: input.usuarioId,
      cnpj,
      razaoSocial,
      nomeFantasia: input.nomeFantasia,
      situacaoCadastral: input.situacaoCadastral,
      cep: input.cep,
      logradouro: input.logradouro,
      numero: input.numero,
      complemento: input.complemento,
      bairro: input.bairro,
      municipio: input.municipio,
      codigoMunicipio: input.codigoMunicipio,
      uf: input.uf,
    });
  }
}
