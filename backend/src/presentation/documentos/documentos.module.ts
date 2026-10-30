import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { DocumentosController } from './documentos.controller';
import { DocumentosProcessamentoModule } from './documentos-processamento.module';

@Module({
  imports: [AuthModule, DocumentosProcessamentoModule],

  controllers: [DocumentosController],

  // Quem importava DocumentosModule continua enxergando os mesmos providers.
  exports: [DocumentosProcessamentoModule],
})
export class DocumentosModule {}
