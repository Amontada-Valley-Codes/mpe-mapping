import type {
  ConfirmacaoDeEmailParaEnviar,
  EnviadorDeEmail,
} from '../../application/cadastro-leve/ports/enviador-de-email';

export class FakeEnviadorDeEmail implements EnviadorDeEmail {
  public enviados: ConfirmacaoDeEmailParaEnviar[] = [];

  async enviarConfirmacaoDeEmail(
    input: ConfirmacaoDeEmailParaEnviar,
  ): Promise<void> {
    this.enviados.push(input);
  }
}