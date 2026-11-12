import type { Provider } from '@nestjs/common';

import { GATEWAY_ASSINATURA } from '../../../application/assinaturas/gateway-assinatura';
import { loadEnv } from '../../../config/env';
import { StripeGateway } from './stripe.gateway';

/** Sem STRIPE_SECRET_KEY o app sobe; fora de produção o pagamento é simulado. */
export const STRIPE_GATEWAY_PROVIDER: Provider = {
  provide: GATEWAY_ASSINATURA,
  useFactory: () => {
    const env = loadEnv();
    return new StripeGateway({
      secretKey: env.STRIPE_SECRET_KEY,
      webhookSecret: env.STRIPE_WEBHOOK_SECRET,
    });
  },
};
