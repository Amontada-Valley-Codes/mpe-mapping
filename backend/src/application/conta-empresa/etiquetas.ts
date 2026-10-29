/**
 * Lista controlada de etiquetas (o que a empresa vende). Provisória: a
 * taxonomia de gêneros ainda vai ser definida. Trocar aqui troca para todos.
 */
export const ETIQUETAS = [
  'Alimentação',
  'Combustíveis',
  'Consultoria e treinamento',
  'Eventos',
  'Informática e equipamentos',
  'Limpeza e higiene',
  'Locação de veículos e transporte',
  'Manutenção predial',
  'Material de escritório',
  'Material hospitalar e saúde',
  'Mobiliário',
  'Obras e reformas',
  'Publicidade e comunicação',
  'Segurança e vigilância',
  'Software e sistemas',
  'Uniformes e têxteis',
] as const;

/** Provisório até a decisão de produto. */
export const LIMITE_ETIQUETAS = 10;

/** Remove repetidas e mantém a ordem; devolve as que não são da lista. */
export function validarEtiquetas(valores: string[]) {
  const unicas = [...new Set(valores.map((v) => v.trim()))].filter(Boolean);
  const invalidas = unicas.filter(
    (v) => !(ETIQUETAS as readonly string[]).includes(v),
  );
  return { unicas, invalidas };
}
