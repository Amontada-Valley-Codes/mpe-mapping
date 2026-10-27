/**
 * Define o que uma sessão pode fazer.
 *
 * COMPLETO: sessão comum, sem restrição adicional.
 * CADASTRO: sessão limitada ao fluxo de cadastro de um responsável ainda
 *           pendente de aprovação. Só acessa rotas que declaram aceitá-la.
 */
export enum EscopoSessao {
  COMPLETO = 'COMPLETO',
  CADASTRO = 'CADASTRO',
}
