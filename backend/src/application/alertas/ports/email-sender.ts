export interface MensagemEmail {
  para: string;
  assunto: string;
  html: string;
  texto?: string;
  /** Mesma chave = mesmo envio: o provedor ignora as repetições dentro da janela dele. */
  chaveIdempotencia?: string;
}

export interface EmailSender {
  enviar(mensagem: MensagemEmail): Promise<void>;
}
