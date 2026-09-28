import { BadRequestException, NotFoundException } from '@nestjs/common';

import { ConfigurarLimiteDiarioService } from '../../src/application/auth/services/configurar-limite-diario.service';
import { FakeUnitOfWork } from '../../src/testing/fakes/fake-unit-of-work';

describe('ATL-0404 — Configurar limite diário de mensagens por empresa', () => {
    let service: ConfigurarLimiteDiarioService;
    let unitOfWork: FakeUnitOfWork;

    beforeEach(() => {
        unitOfWork = new FakeUnitOfWork();
        service = new ConfigurarLimiteDiarioService(unitOfWork);
    });

    it('deve configurar um limite diário válido', async () => {
        const empresa = await unitOfWork.empresas.criar({
            usuarioId: 'usr_01',
            cnpj: '12345678000199',
            razaoSocial: 'Empresa Teste LTDA',
        });

        const resultado = await service.executar(empresa.cnpj, 100);

        expect(resultado).toEqual({
            cnpj: empresa.cnpj,
            limiteDiario: 100,
        });

        expect(empresa.limiteDiario).toBe(100);
    });

    it('deve atualizar um limite diário existente', async () => {
        const empresa = await unitOfWork.empresas.criar({
            usuarioId: 'usr_01',
            cnpj: '12345678000199',
            razaoSocial: 'Empresa Teste LTDA',
        });

        empresa.limiteDiario = 100;

        const resultado = await service.executar(empresa.cnpj, 200);

        expect(resultado).toEqual({
            cnpj: empresa.cnpj,
            limiteDiario: 200,
        });

        expect(empresa.limiteDiario).toBe(200);
    });

    it('deve aceitar limite diário igual a zero', async () => {
        const empresa = await unitOfWork.empresas.criar({
            usuarioId: 'usr_01',
            cnpj: '12345678000199',
            razaoSocial: 'Empresa Teste LTDA',
        });

        const resultado = await service.executar(empresa.cnpj, 0);

        expect(resultado).toEqual({
            cnpj: empresa.cnpj,
            limiteDiario: 0,
        });

        expect(empresa.limiteDiario).toBe(0);
    });

    it('deve rejeitar limite diário negativo', async () => {
        const empresa = await unitOfWork.empresas.criar({
            usuarioId: 'usr_01',
            cnpj: '12345678000199',
            razaoSocial: 'Empresa Teste LTDA',
        });

        await expect(
            service.executar(empresa.cnpj, -1),
        ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('deve rejeitar limite diário que não seja inteiro', async () => {
        const empresa = await unitOfWork.empresas.criar({
            usuarioId: 'usr_01',
            cnpj: '12345678000199',
            razaoSocial: 'Empresa Teste LTDA',
        });

        await expect(
            service.executar(empresa.cnpj, 10.5),
        ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('deve retornar 404 quando a empresa não existir', async () => {
        await expect(
            service.executar('12345678000199', 100),
        ).rejects.toBeInstanceOf(NotFoundException);
    });
});