import { Module } from '@nestjs/common';

import { ConsultarMpeMappingService } from '../../../application/services/consultar-mpe-mapping.service';
import { MpeMappingClient } from './mpe-mapping.client';
import { MpeMappingController } from './mpe-mapping.controller';

@Module({
  controllers: [
    MpeMappingController,
  ],

  providers: [
    MpeMappingClient,
    {
      provide: ConsultarMpeMappingService,
      useFactory: (
        mpeMapping: MpeMappingClient,
      ) =>
        new ConsultarMpeMappingService(
          mpeMapping,
        ),
      inject: [MpeMappingClient],
    },
  ],

  exports: [
    ConsultarMpeMappingService,
  ],
})
export class MpeMappingModule {}