export type MotivoFalhaEmail =
  'NAO_CONFIGURADO' | 'TIMEOUT' | 'CONEXAO' | 'RECUSADO';

const MENSAGENS: Record<MotivoFalhaEmail, string> = {
  NAO_CONFIGURADO: 'O envio de e-mail não está configurado.',
  TIMEOUT: 'O provedor de e-mail demorou demais para responder.',
  CONEXAO: 'Não foi possível conectar ao provedor de e-mail.',
  RECUSADO: 'O provedor de e-mail recusou o envio.',
};

// Não é um AppError: o e-mail é um efeito colateral e a falha dele não vira resposta HTTP.
// Quem chama decide o que fazer (registrar e seguir). A mensagem não carrega destinatário nem conteúdo.
export class EmailSenderError extends Error {
  constructor(
    public readonly motivo: MotivoFalhaEmail,
    public readonly status?: number,
  ) {
    super(
      status === undefined
        ? MENSAGENS[motivo]
        : `${MENSAGENS[motivo]} (HTTP ${status})`,
    );

    this.name = 'EmailSenderError';
  }
}
