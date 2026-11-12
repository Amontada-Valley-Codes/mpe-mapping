import { escaparHtml } from '../../alertas/templates/formatacao-email';

/** E-mail com o link de troca de senha. Não leva nome nem dado da conta. */
export function montarEmailRedefinicaoSenha(link: string) {
  const antes = [
    'Olá.',
    'Recebemos um pedido para trocar a senha da sua conta no Atlas.',
  ];
  const depois = [
    'O link vale por 1 hora e só pode ser usado uma vez.',
    'Se não foi você, ignore este e-mail: a sua senha continua a mesma.',
  ];
  const paragrafo = (linha: string) => `<p>${escaparHtml(linha)}</p>`;

  return {
    assunto: 'Troque a sua senha do Atlas',
    texto: [
      ...antes,
      `Crie uma senha nova neste link: ${link}`,
      ...depois,
    ].join('\n\n'),
    html: [
      ...antes.map(paragrafo),
      `<p><a href="${escaparHtml(link)}">Criar uma senha nova</a></p>`,
      ...depois.map(paragrafo),
    ].join(''),
  };
}
