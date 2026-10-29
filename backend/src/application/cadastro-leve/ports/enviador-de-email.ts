export type ConfirmacaoDeEmailParaEnviar = {
  para: string;
  nome: string;
  token: string;
};

export interface EnviadorDeEmail {
  enviarConfirmacaoDeEmail(
    input: ConfirmacaoDeEmailParaEnviar,
  ): Promise<void>;
}