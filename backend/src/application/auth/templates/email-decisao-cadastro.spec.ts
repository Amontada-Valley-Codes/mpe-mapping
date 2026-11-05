import { TipoDecisaoCadastro, TipoDocumento } from '../../../domain/enums';
import { montarEmailDecisaoCadastro } from './email-decisao-cadastro';

const base = {
  nomeResponsavel: 'Maria',
  razaoSocial: 'Padaria Doce LTDA',
  motivo: null,
  tipoDocumento: null,
};

describe('montarEmailDecisaoCadastro', () => {
  it('aprovação', () => {
    const email = montarEmailDecisaoCadastro({
      ...base,
      tipo: TipoDecisaoCadastro.APROVAR,
    });

    expect(email.assunto).toBe('Seu cadastro foi aprovado');
    expect(email.texto).toContain('Padaria Doce LTDA');
  });

  it('correção cita o documento e o motivo em português claro', () => {
    const email = montarEmailDecisaoCadastro({
      ...base,
      tipo: TipoDecisaoCadastro.SOLICITAR_CORRECAO,
      tipoDocumento: TipoDocumento.COMPROVANTE_ENDERECO,
      motivo: 'Conta de luz muito antiga.',
    });

    expect(email.texto).toContain('Comprovante de endereço');
    expect(email.texto).toContain('Conta de luz muito antiga.');
  });

  it('rejeição traz a justificativa', () => {
    const email = montarEmailDecisaoCadastro({
      ...base,
      tipo: TipoDecisaoCadastro.REJEITAR,
      motivo: 'CNPJ baixado.',
    });

    expect(email.assunto).toBe('Seu cadastro não foi aprovado');
    expect(email.texto).toContain('CNPJ baixado.');
  });

  it('escapa HTML vindo do motivo e da razão social', () => {
    const email = montarEmailDecisaoCadastro({
      ...base,
      razaoSocial: '<b>X</b>',
      tipo: TipoDecisaoCadastro.REJEITAR,
      motivo: '<img src="x" onerror="alert(1)">',
    });

    expect(email.html).not.toContain('<img');
    expect(email.html).not.toContain('<b>');
  });

  it('usa textos neutros quando faltam nome e razão social', () => {
    const email = montarEmailDecisaoCadastro({
      tipo: TipoDecisaoCadastro.APROVAR,
      nomeResponsavel: ' ',
      razaoSocial: null,
      motivo: null,
      tipoDocumento: null,
    });

    expect(email.texto).toContain('Olá, responsável.');
    expect(email.texto).toContain('sua empresa');
  });
});
