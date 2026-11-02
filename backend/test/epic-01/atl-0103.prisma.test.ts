import { Test } from '@nestjs/testing';
import { jest } from '@jest/globals';
import { DatabaseModule } from '../../src/infrastructure/database/database.module';
import { PrismaService } from '../../src/infrastructure/database/prisma/prisma.service';

describe('ATL-0103 - Prisma Integration', () => {
  let prisma: PrismaService;

  beforeEach(async () => {
    process.env.DATABASE_URL =
      process.env.DATABASE_URL ?? 'postgresql://test:test@localhost:5432/test';

    const moduleRef = await Test.createTestingModule({
      imports: [DatabaseModule],
    }).compile();

    prisma = moduleRef.get(PrismaService);
  });

  afterEach(async () => {
    if (prisma) {
      await prisma.$disconnect();
    }
  });

  it('deve disponibilizar uma única instância compartilhada do PrismaService', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [DatabaseModule],
    }).compile();

    const first = moduleRef.get(PrismaService);
    const second = moduleRef.get(PrismaService);

    expect(first).toBe(second);

    await first.$disconnect();
  });

  it('deve conectar no banco durante o lifecycle do módulo', async () => {
    const connectSpy = jest
      .spyOn(prisma, '$connect')
      .mockResolvedValue(undefined);

    await prisma.onModuleInit();

    expect(connectSpy).toHaveBeenCalledTimes(1);

    connectSpy.mockRestore();
  });

  it('deve desconectar no shutdown do módulo', async () => {
    const disconnectSpy = jest
      .spyOn(prisma, '$disconnect')
      .mockResolvedValue(undefined);

    await prisma.onModuleDestroy();

    expect(disconnectSpy).toHaveBeenCalledTimes(1);

    disconnectSpy.mockRestore();
  });

  it('deve executar checkConnection quando o banco estiver disponível', async () => {
    const querySpy = jest
      .spyOn(prisma, '$queryRaw')
      .mockResolvedValue([{ '?column?': 1 }] as never);

    await expect(prisma.checkConnection()).resolves.toBeUndefined();

    expect(querySpy).toHaveBeenCalledTimes(1);

    querySpy.mockRestore();
  });
});
