import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Perfil } from '../../../domain/enums';
import {
  DOCUMENTO_OWNERSHIP_READER,
  EMPRESA_OWNERSHIP_READER,
  UNIT_OF_WORK,
} from '../../../application/auth/auth.tokens';
import type { OwnershipReader } from '../../../application/auth/ports/ownership-reader';
import type { UnitOfWork } from '../../../domain/repositories/unit-of-work';
import {
  OWNERSHIP_RESOURCE_KEY,
  type OwnershipResource,
} from '../decorators/check-ownership.decorator';

@Injectable()
export class OwnershipGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,

    @Inject(EMPRESA_OWNERSHIP_READER)
    private readonly empresaOwnershipReader: OwnershipReader,

    @Inject(DOCUMENTO_OWNERSHIP_READER)
    private readonly documentoOwnershipReader: OwnershipReader,

    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const resource = this.reflector.getAllAndOverride<OwnershipResource>(
      OWNERSHIP_RESOURCE_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!resource) {
      return true;
    }

    const request = context.switchToHttp().getRequest();

    const usuario = request.user;

    if (!usuario) {
      return false;
    }

    if (usuario.perfil === Perfil.ADMIN || usuario.perfil === Perfil.GESTOR) {
      return true;
    }

    const resourceId = request.params?.id;

    if (!resourceId) {
      throw new ForbiddenException();
    }

    const ownershipReader =
      resource === 'empresa'
        ? this.empresaOwnershipReader
        : this.documentoOwnershipReader;

    const empresaDoRecurso =
      await ownershipReader.findOwnerCompanyId(resourceId);

    if (!empresaDoRecurso) {
      throw new ForbiddenException();
    }

    const empresaDoUsuario = await this.unitOfWork.executar(
      async (repositorios) => {
        return repositorios.empresas.buscarPorUsuarioId(usuario.id);
      },
    );

    if (!empresaDoUsuario) {
      throw new ForbiddenException();
    }

    if (empresaDoRecurso !== empresaDoUsuario.id) {
      throw new ForbiddenException();
    }

    return true;
  }
}
