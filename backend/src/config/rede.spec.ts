import { describe, expect, it } from '@jest/globals';

import { expoeDocumentacao, hostDeEscuta } from './rede';

describe('hostDeEscuta', () => {
  it('em produção escuta só em 127.0.0.1 (atrás do nginx)', () => {
    expect(hostDeEscuta({ NODE_ENV: 'production' })).toBe('127.0.0.1');
  });

  it('fora de produção mantém 0.0.0.0, para o dia a dia de desenvolvimento', () => {
    expect(hostDeEscuta({ NODE_ENV: 'development' })).toBe('0.0.0.0');
    expect(hostDeEscuta({ NODE_ENV: 'test' })).toBe('0.0.0.0');
  });

  it('HOST sobrescreve nos dois casos (ex.: contêiner)', () => {
    expect(hostDeEscuta({ NODE_ENV: 'production', HOST: '0.0.0.0' })).toBe(
      '0.0.0.0',
    );
    expect(hostDeEscuta({ NODE_ENV: 'development', HOST: '127.0.0.1' })).toBe(
      '127.0.0.1',
    );
  });
});

describe('expoeDocumentacao', () => {
  it('o /docs só existe fora de produção', () => {
    expect(expoeDocumentacao({ NODE_ENV: 'production' })).toBe(false);
    expect(expoeDocumentacao({ NODE_ENV: 'development' })).toBe(true);
    expect(expoeDocumentacao({ NODE_ENV: 'test' })).toBe(true);
  });
});
