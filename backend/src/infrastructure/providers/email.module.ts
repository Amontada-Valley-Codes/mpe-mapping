import { Module } from '@nestjs/common';

import { EMAIL_SENDER } from '../../application/alertas/alertas.tokens';
import { loadEnv } from '../../config/env';
import { ResendEmailSender } from './resend-email-sender';

@Module({
  providers: [
    {
      provide: EMAIL_SENDER,
      useFactory: () => {
        const env = loadEnv();

        return new ResendEmailSender({
          apiKey: env.RESEND_API_KEY,
          from: env.EMAIL_FROM,
        });
      },
    },
  ],
  exports: [EMAIL_SENDER],
})
export class EmailModule {}
