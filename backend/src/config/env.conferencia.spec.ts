import { describe, expect, it } from '@jest/globals';

import { loadEnv } from './env';

describe('loadEnv - conferência', () => {
    const base = {
        MPE_MAPPING_API_URL: 'http://127.0.0.1:8000',
    };

    it('deve usar os valores padrão de confiança', () => {
        const env = loadEnv(base);

        expect(env.CONFERENCIA_CONFIANCA_MINIMA).toBe(0.7);
        expect(env.CONFERENCIA_CONFIANCA_ALTA).toBe(0.9);
    });

    it('deve aceitar valores personalizados de confiança', () => {
        const env = loadEnv({
            ...base,
            CONFERENCIA_CONFIANCA_MINIMA: '0.6',
            CONFERENCIA_CONFIANCA_ALTA: '0.85',
        });

        expect(env.CONFERENCIA_CONFIANCA_MINIMA).toBe(0.6);
        expect(env.CONFERENCIA_CONFIANCA_ALTA).toBe(0.85);
    });

    it.each([
        'CONFERENCIA_CONFIANCA_MINIMA',
        'CONFERENCIA_CONFIANCA_ALTA',
    ])('deve rejeitar %s acima de 1', (nome) => {
        expect(() =>
            loadEnv({
                ...base,
                [nome]: '1.1',
            }),
        ).toThrow(nome);
    });

    it.each([
        'CONFERENCIA_CONFIANCA_MINIMA',
        'CONFERENCIA_CONFIANCA_ALTA',
    ])('deve rejeitar %s abaixo de 0', (nome) => {
        expect(() =>
            loadEnv({
                ...base,
                [nome]: '-0.1',
            }),
        ).toThrow(nome);
    });
});