import { SetMetadata } from '@nestjs/common';

export const OWNERSHIP_RESOURCE_KEY = 'ownership_resource';

export type OwnershipResource = 'empresa' | 'documento';

export const CheckOwnership = (resource: OwnershipResource) =>
  SetMetadata(OWNERSHIP_RESOURCE_KEY, resource);
