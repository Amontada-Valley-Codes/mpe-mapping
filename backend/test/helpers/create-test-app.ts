import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { createApplication } from '../../src/main';

export async function createTestApp(): Promise<NestFastifyApplication> {
  const app = await createApplication();
  await app.init();
  return app;
}

export async function closeTestApp(app: NestFastifyApplication): Promise<void> {
  await app.close();
}
