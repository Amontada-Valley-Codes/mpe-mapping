// Dados de exemplo da área do Administrador, usados só no modo de exemplo
// (NEXT_PUBLIC_USE_MOCK_AUTH=true). Com dados reais, Empresas vem da API
// (hooks.ts), assim como Usuários; Assinaturas ainda não tem rota. As datas
// são relativas a hoje, para o exemplo não envelhecer.

export type Porte = "ME" | "EPP" | "Outros";
export type Cadastro =
  "validado" | "pendencia" | "revisao" | "rejeitado" | "bloqueado";
export type Assinatura =
  | "ativa"
  | "pix"
  | "pendente"
  | "recusado"
  | "cancelada"
  | "semplano";
export type Perfil = "empresa" | "gestor" | "admin" | "gratis";

export const STATUS: Record<
  Cadastro | Assinatura | "ativo" | "inativo",
  { txt: string; bg: string; fg: string }
> = {
  validado: { txt: "Validado", bg: "#e7f5ee", fg: "#17603f" },
  pendencia: { txt: "Pendência", bg: "#fef3c7", fg: "#6b4e00" },
  revisao: { txt: "Revisão manual", bg: "#e8f0fb", fg: "#0b4fb3" },
  rejeitado: { txt: "Rejeitado", bg: "#fde8e7", fg: "#9b1c14" },
  bloqueado: { txt: "Bloqueado", bg: "#eef2f6", fg: "#3d5466" },
  ativa: { txt: "Ativa", bg: "#e7f5ee", fg: "#17603f" },
  pix: { txt: "Aguardando Pix", bg: "#fef3c7", fg: "#6b4e00" },
  pendente: { txt: "Aguardando pagamento", bg: "#fef3c7", fg: "#6b4e00" },
  recusado: { txt: "Cartão recusado", bg: "#fde8e7", fg: "#9b1c14" },
  cancelada: { txt: "Cancelada", bg: "#eef2f6", fg: "#3d5466" },
  semplano: { txt: "Sem assinatura", bg: "#eef2f6", fg: "#3d5466" },
  ativo: { txt: "Ativo", bg: "#e7f5ee", fg: "#17603f" },
  inativo: { txt: "Inativo", bg: "#eef2f6", fg: "#3d5466" },
};

export const PORTE: Record<Porte, { label: string; color: string }> = {
  ME: { label: "Microempresa (ME)", color: "#1677ff" },
  EPP: { label: "Pequeno porte (EPP)", color: "#0c9aa3" },
  Outros: { label: "Demais empresas", color: "#c47f0a" },
};

export const PERFIL: Record<Perfil, string> = {
  empresa: "Empresa",
  gestor: "Gestor Público",
  admin: "Administrador",
  gratis: "Conta grátis",
};

export type Empresa = {
  id: string;
  nome: string;
  cnpj: string;
  local: string;
  porte: Porte;
  cadastro: Cadastro;
  assinatura: Assinatura;
  /** Data do cadastro. */
  desde: Date;
  /** Desde quando está com pendência (só para cadastro "pendencia"). */
  pendenteDesde?: Date;
  forma?: "Cartão" | "Pix";
};

export type Revisao = {
  id: string;
  enviado: Date;
  resp: string;
  motivo: string;
  arquivo: string;
  tamanho: string;
  cnaes: string;
  email: string;
};

export type Usuario = {
  id: string;
  nome: string;
  email: string;
  perfil: Perfil;
  org: string;
  local?: string;
  desde: Date;
  ultimoAcesso: Date;
  /** Assinatura de gestor (os de empresa seguem a da empresa). */
  assinatura?: Assinatura;
  forma?: "Cartão" | "Pix";
};

const dayMs = 86_400_000;
function at(today: Date, daysAgo: number, h = 10, m = 0) {
  const d = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - daysAgo,
    h,
    m,
  );
  return d;
}

export function buildAdminDemo(today = new Date()) {
  const empresas: Empresa[] = [
    {
      id: "e01",
      nome: "Horizonte Soluções Ltda.",
      cnpj: "41.882.305/0001-19",
      local: "Fortaleza/CE",
      porte: "ME",
      cadastro: "validado",
      assinatura: "ativa",
      forma: "Cartão",
      desde: at(today, 71),
    },
    {
      id: "e02",
      nome: "Doce Lar Alimentos Ltda.",
      cnpj: "30.118.442/0001-71",
      local: "Aracoiaba/CE",
      porte: "ME",
      cadastro: "validado",
      assinatura: "pix",
      forma: "Pix",
      desde: at(today, 4, 15, 20),
    },
    {
      id: "e03",
      nome: "Mercado São Bento Ltda.",
      cnpj: "18.902.117/0001-56",
      local: "Aquiraz/CE",
      porte: "ME",
      cadastro: "revisao",
      assinatura: "semplano",
      desde: at(today, 2, 9, 42),
    },
    {
      id: "e04",
      nome: "Construtora Litoral Leste Ltda.",
      cnpj: "27.664.019/0001-02",
      local: "Aracati/CE",
      porte: "EPP",
      cadastro: "revisao",
      assinatura: "semplano",
      desde: at(today, 2, 16, 10),
    },
    {
      id: "e05",
      nome: "Sertão Gráfica e Editora Ltda.",
      cnpj: "22.507.390/0001-48",
      local: "Araripe/CE",
      porte: "EPP",
      cadastro: "validado",
      assinatura: "ativa",
      forma: "Cartão",
      desde: at(today, 105),
    },
    {
      id: "e06",
      nome: "Nordeste Equipamentos S.A.",
      cnpj: "09.335.761/0001-20",
      local: "Fortaleza/CE",
      porte: "Outros",
      cadastro: "validado",
      assinatura: "recusado",
      forma: "Cartão",
      desde: at(today, 211),
    },
    {
      id: "e07",
      nome: "Vale Verde Hortifrúti Ltda.",
      cnpj: "35.440.208/0001-63",
      local: "Aratuba/CE",
      porte: "ME",
      cadastro: "pendencia",
      assinatura: "semplano",
      desde: at(today, 16),
      pendenteDesde: at(today, 12),
    },
    {
      id: "e08",
      nome: "Ponto Certo Papelaria Ltda.",
      cnpj: "23.415.880/0001-34",
      local: "Assaré/CE",
      porte: "ME",
      cadastro: "revisao",
      assinatura: "semplano",
      desde: at(today, 4, 14, 5),
    },
    {
      id: "e09",
      nome: "Clima Serviços Técnicos Ltda.",
      cnpj: "28.771.904/0001-95",
      local: "Caucaia/CE",
      porte: "EPP",
      cadastro: "validado",
      assinatura: "cancelada",
      forma: "Cartão",
      desde: at(today, 274),
    },
    {
      id: "e10",
      nome: "TecnoServ Informática Ltda.",
      cnpj: "31.207.554/0001-80",
      local: "Sobral/CE",
      porte: "EPP",
      cadastro: "revisao",
      assinatura: "semplano",
      desde: at(today, 3, 10, 31),
    },
    {
      id: "e11",
      nome: "Litoral Limpeza e Conservação Ltda.",
      cnpj: "19.640.332/0001-07",
      local: "Amontada/CE",
      porte: "EPP",
      cadastro: "validado",
      assinatura: "ativa",
      forma: "Pix",
      desde: at(today, 48),
    },
    {
      id: "e12",
      nome: "Caririense Materiais de Construção Ltda.",
      cnpj: "26.118.903/0001-44",
      local: "Aurora/CE",
      porte: "ME",
      cadastro: "pendencia",
      assinatura: "semplano",
      desde: at(today, 6),
      pendenteDesde: at(today, 5),
    },
  ];

  // Só documentos ilegíveis vão para revisão manual; o CNPJ já foi conferido.
  const revisoes: Revisao[] = [
    {
      id: "e08",
      enviado: at(today, 4, 14, 5),
      resp: "Joana Alves",
      motivo: "Foto tirada com pouca luz.",
      arquivo: "cartao-cnpj.jpg",
      tamanho: "JPG · 1,4 MB",
      cnaes: "4761-0/03",
      email: "contato@pontocerto.com.br",
    },
    {
      id: "e10",
      enviado: at(today, 3, 10, 31),
      resp: "Marcos Lima",
      motivo: "Imagem tremida.",
      arquivo: "IMG_2041.jpg",
      tamanho: "JPG · 2,1 MB",
      cnaes: "6201-5/01, 9511-8/00",
      email: "comercial@tecnoserv.com.br",
    },
    {
      id: "e03",
      enviado: at(today, 2, 9, 42),
      resp: "Francisco Rocha",
      motivo: "Digitalização com páginas cortadas.",
      arquivo: "contrato-social.pdf",
      tamanho: "PDF · 1,2 MB",
      cnaes: "4712-1/00",
      email: "financeiro@saobento.com.br",
    },
    {
      id: "e04",
      enviado: at(today, 2, 16, 10),
      resp: "Renata Costa",
      motivo: "Texto apagado em algumas partes.",
      arquivo: "cnpj-litoral.pdf",
      tamanho: "PDF · 640 KB",
      cnaes: "4120-4/00, 4399-1/03",
      email: "obras@litoralleste.com.br",
    },
  ];

  const usuarios: Usuario[] = [
    {
      id: "u01",
      nome: "Ana Ribeiro",
      email: "ana@horizontesolucoes.com.br",
      perfil: "empresa",
      org: "Horizonte Soluções Ltda.",
      desde: at(today, 71),
      ultimoAcesso: at(today, 0, 9, 12),
    },
    {
      id: "u02",
      nome: "Carlos Menezes",
      email: "carlos.menezes@aquiraz.ce.gov.br",
      perfil: "gestor",
      org: "Prefeitura de Aquiraz",
      local: "Aquiraz/CE",
      desde: at(today, 64),
      ultimoAcesso: at(today, 0, 8, 47),
      assinatura: "ativa",
      forma: "Pix",
    },
    {
      id: "u03",
      nome: "Joana Alves",
      email: "joana@pontocerto.com.br",
      perfil: "empresa",
      org: "Ponto Certo Papelaria Ltda.",
      desde: at(today, 4, 14, 5),
      ultimoAcesso: at(today, 4, 14, 20),
    },
    {
      id: "u04",
      nome: "Luíza Pereira",
      email: "luiza.pereira@araripe.ce.gov.br",
      perfil: "gestor",
      org: "Prefeitura de Araripe",
      local: "Araripe/CE",
      desde: at(today, 3, 11, 0),
      ultimoAcesso: at(today, 1, 17, 30),
      assinatura: "pix",
      forma: "Pix",
    },
    {
      id: "u05",
      nome: "Paulo Sales",
      email: "paulo@sertaografica.com.br",
      perfil: "empresa",
      org: "Sertão Gráfica e Editora Ltda.",
      desde: at(today, 105),
      ultimoAcesso: at(today, 5, 16, 2),
    },
    {
      id: "u06",
      nome: "Rita Nogueira",
      email: "rita@climaservicos.com.br",
      perfil: "empresa",
      org: "Clima Serviços Técnicos Ltda.",
      desde: at(today, 274),
      ultimoAcesso: at(today, 123, 10, 0),
    },
    {
      id: "u07",
      nome: "Tiago Andrade",
      email: "tiago.andrade@sebrae.com.br",
      perfil: "gestor",
      org: "SEBRAE-CE",
      local: "Fortaleza/CE",
      desde: at(today, 90),
      ultimoAcesso: at(today, 1, 11, 5),
      assinatura: "ativa",
      forma: "Cartão",
    },
    {
      id: "u08",
      nome: "Marcos Lima",
      email: "comercial@tecnoserv.com.br",
      perfil: "empresa",
      org: "TecnoServ Informática Ltda.",
      desde: at(today, 3, 10, 31),
      ultimoAcesso: at(today, 3, 10, 40),
    },
  ];

  return { empresas, revisoes, usuarios, today };
}

// ------------------------------------------------------------------ formatos

export const dataBR = (d: Date) => d.toLocaleDateString("pt-BR");
export const horaBR = (d: Date) =>
  d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

export function diasAtras(d: Date, today: Date) {
  const a = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const b = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((a.getTime() - b.getTime()) / dayMs);
}

export function haDias(n: number) {
  if (n <= 0) return "hoje";
  if (n === 1) return "ontem";
  return `há ${n} dias`;
}

/** "hoje, 09:12", "ontem, 17:30" ou "11/10/2026". */
export function quando(d: Date, today: Date) {
  const n = diasAtras(d, today);
  if (n === 0) return `hoje, ${horaBR(d)}`;
  if (n === 1) return `ontem, ${horaBR(d)}`;
  return dataBR(d);
}

export const brl = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const plural = (n: number, um: string, varios: string) =>
  `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;
