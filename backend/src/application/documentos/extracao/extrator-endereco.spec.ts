import { ExtratorEndereco } from './extrator-endereco';

describe('ExtratorEndereco', () => {
    const extrator = new ExtratorEndereco();

    it('deve preservar os componentes originais do endereço', () => {
        const resultado = extrator.extrair({
            logradouro: 'Avenida Santos Dumont',
            numero: '123',
            complemento: 'Sala 02',
            bairro: 'Centro',
            municipio: 'Fortaleza',
            uf: 'CE',
            cep: '60.150-161',
        });

        expect(resultado.valorOriginal).toEqual({
            logradouro: 'Avenida Santos Dumont',
            numero: '123',
            complemento: 'Sala 02',
            bairro: 'Centro',
            municipio: 'Fortaleza',
            uf: 'CE',
            cep: '60.150-161',
        });
    });

    it('deve normalizar os componentes textuais', () => {
        const resultado = extrator.extrair({
            logradouro: 'Av. Santos Dumont',
            numero: '123',
            complemento: 'Sala 02',
            bairro: 'Centro',
            municipio: 'Fortaleza',
            uf: 'CE',
            cep: '60.150-161',
        });

        expect(resultado.valorNormalizado).toEqual({
            logradouro: 'AV SANTOS DUMONT',
            numero: '123',
            complemento: 'SALA 02',
            bairro: 'CENTRO',
            municipio: 'FORTALEZA',
            uf: 'CE',
            cep: '60150161',
        });
    });

    it('deve manter componentes ausentes como undefined', () => {
        const resultado = extrator.extrair({
            logradouro: 'Rua Principal',
            numero: '10',
            municipio: 'Fortaleza',
            uf: 'CE',
        });

        expect(resultado.valorNormalizado).toEqual({
            logradouro: 'RUA PRINCIPAL',
            numero: '10',
            complemento: undefined,
            bairro: undefined,
            municipio: 'FORTALEZA',
            uf: 'CE',
            cep: undefined,
        });
    });
});