import { describe, expect, it } from '@jest/globals';

import { FakeEmailSender } from './fake-email-sender';

describe('FakeEmailSender', () => {
  it('deve guardar as mensagens na ordem em que foram enviadas', async () => {
    const sender = new FakeEmailSender();

    await sender.enviar({ para: 'a@x.com', assunto: 'Um', html: '<p>1</p>' });
    await sender.enviar({ para: 'b@x.com', assunto: 'Dois', html: '<p>2</p>' });

    expect(sender.enviados.map((m) => m.assunto)).toEqual(['Um', 'Dois']);
  });

  it('deve começar sem nenhuma mensagem', () => {
    expect(new FakeEmailSender().enviados).toEqual([]);
  });
});
