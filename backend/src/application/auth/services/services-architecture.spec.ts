import {
  describe,
  expect,
  it,
} from '@jest/globals';

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

function listarArquivosTypeScript(
  diretorio: string,
): string[] {
  return readdirSync(diretorio, {
    withFileTypes: true,
  }).flatMap((entrada) => {
    const caminho = join(
      diretorio,
      entrada.name,
    );

    if (entrada.isDirectory()) {
      return listarArquivosTypeScript(caminho);
    }

    if (
      entrada.isFile() &&
      entrada.name.endsWith('.ts') &&
      !entrada.name.endsWith('.spec.ts')
    ) {
      return [caminho];
    }

    return [];
  });
}

describe('Arquitetura dos services', () => {
  it('services não devem importar Prisma diretamente', () => {
    const servicesDirectory = __dirname;

    const arquivos =
      listarArquivosTypeScript(
        servicesDirectory,
      );

    for (const arquivo of arquivos) {
      const conteudo = readFileSync(
        arquivo,
        'utf8',
      );

      expect(conteudo).not.toMatch(
        /@prisma\/client/,
      );

      expect(conteudo).not.toMatch(
        /generated[\\/]+prisma/,
      );

      expect(conteudo).not.toMatch(
        /\bPrismaClient\b/,
      );

      expect(conteudo).not.toMatch(
        /\bPrismaService\b/,
      );
    }
  });
});