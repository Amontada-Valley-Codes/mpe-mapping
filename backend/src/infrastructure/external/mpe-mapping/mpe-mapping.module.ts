import { Module } from '@nestjs/common';

import { MpeMappingClient } from './mpe-mapping.client';

@Module({
  providers: [
    MpeMappingClient,
  ],

  exports: [
    MpeMappingClient,
  ],
})
export class MpeMappingModule {}