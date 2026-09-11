import type { Empresa } from "@/features/companies/types/empresa";

type EmpresaSemCoordenadas = Omit<
  Empresa,
  "latitude" | "longitude"
>;

const coordenadasMunicipios: Record<
  string,
  { latitude: number; longitude: number }
> = {
  Fortaleza: {
    latitude: -3.7319,
    longitude: -38.5267,
  },

  Sobral: {
    latitude: -3.6894,
    longitude: -40.3482,
  },

  "Juazeiro do Norte": {
    latitude: -7.2131,
    longitude: -39.3152,
  },

  Caucaia: {
    latitude: -3.7361,
    longitude: -38.6531,
  },

  Maracanaú: {
    latitude: -3.8767,
    longitude: -38.6257,
  },

  Crato: {
    latitude: -7.2342,
    longitude: -39.4096,
  },

  Quixadá: {
    latitude: -4.9714,
    longitude: -39.0153,
  },

  Iguatu: {
    latitude: -6.3594,
    longitude: -39.2987,
  },

  Aquiraz: {
    latitude: -3.9014,
    longitude: -38.391,
  },

  Itapipoca: {
    latitude: -3.4993,
    longitude: -39.5836,
  },

  Aracati: {
    latitude: -4.5612,
    longitude: -37.7697,
  },

  Russas: {
    latitude: -4.9407,
    longitude: -37.9758,
  },

  Horizonte: {
    latitude: -4.094,
    longitude: -38.4919,
  },

  Eusébio: {
    latitude: -3.8925,
    longitude: -38.4559,
  },

  Canindé: {
    latitude: -4.3581,
    longitude: -39.3117,
  },

  Tianguá: {
    latitude: -3.7322,
    longitude: -40.9917,
  },

  Crateús: {
    latitude: -5.1677,
    longitude: -40.6536,
  },
};

const empresasBase: EmpresaSemCoordenadas[] = [
  {
    id: "1",
    razaoSocial: "Mercadinho Bom Preço LTDA",
    nomeFantasia: "Mercadinho Bom Preço",
    cnpj: "12.345.678/0001-90",
    municipio: "Fortaleza",
    setor: "Comércio",
    porte: "ME",
    naturezaDespesa: "Material de Consumo",
    valorRelacionado: 125430,
  },
  {
    id: "2",
    razaoSocial: "Padaria Pão Quente LTDA",
    nomeFantasia: "Padaria Pão Quente",
    cnpj: "23.456.789/0001-10",
    municipio: "Sobral",
    setor: "Alimentação",
    porte: "ME",
    naturezaDespesa: "Material de Consumo",
    valorRelacionado: 98210,
  },
  {
    id: "3",
    razaoSocial: "TechSolutions LTDA",
    nomeFantasia: "TechSolutions",
    cnpj: "34.567.890/0001-20",
    municipio: "Juazeiro do Norte",
    setor: "Tecnologia",
    porte: "EPP",
    naturezaDespesa: "Serviços de TIC - Pessoa Jurídica",
    valorRelacionado: 76540,
  },
  {
    id: "4",
    razaoSocial: "Construtora Nova Era LTDA",
    nomeFantasia: "Construtora Nova Era",
    cnpj: "45.678.901/0001-30",
    municipio: "Caucaia",
    setor: "Construção",
    porte: "EPP",
    naturezaDespesa: "Obras e Instalações",
    valorRelacionado: 64890,
  },
  {
    id: "5",
    razaoSocial: "SuperLimp Serviços LTDA",
    nomeFantasia: "SuperLimp Serviços",
    cnpj: "56.789.012/0001-40",
    municipio: "Maracanaú",
    setor: "Serviços",
    porte: "ME",
    naturezaDespesa:
      "Outros Serviços de Terceiros - Pessoa Jurídica",
    valorRelacionado: 48230,
  },
  {
    id: "6",
    razaoSocial: "Comercial Fortaleza LTDA",
    nomeFantasia: "Comercial Fortaleza",
    cnpj: "67.890.123/0001-50",
    municipio: "Fortaleza",
    setor: "Comércio",
    porte: "EPP",
    naturezaDespesa: "Material de Consumo",
    valorRelacionado: 184500,
  },
  {
    id: "7",
    razaoSocial: "Digital Ceará Tecnologia LTDA",
    nomeFantasia: "Digital Ceará",
    cnpj: "78.901.234/0001-60",
    municipio: "Fortaleza",
    setor: "Tecnologia",
    porte: "ME",
    naturezaDespesa: "Serviços de TIC - Pessoa Jurídica",
    valorRelacionado: 143800,
  },
  {
    id: "8",
    razaoSocial: "Sobral Serviços Administrativos LTDA",
    nomeFantasia: "Sobral Serviços",
    cnpj: "89.012.345/0001-70",
    municipio: "Sobral",
    setor: "Serviços",
    porte: "EPP",
    naturezaDespesa:
      "Outros Serviços de Terceiros - Pessoa Jurídica",
    valorRelacionado: 112600,
  },
  {
    id: "9",
    razaoSocial: "Cariri Construções LTDA",
    nomeFantasia: "Cariri Construções",
    cnpj: "90.123.456/0001-80",
    municipio: "Juazeiro do Norte",
    setor: "Construção",
    porte: "EPP",
    naturezaDespesa: "Obras e Instalações",
    valorRelacionado: 215000,
  },
  {
    id: "10",
    razaoSocial: "Caucaia Distribuidora LTDA",
    nomeFantasia: "Caucaia Distribuidora",
    cnpj: "10.234.567/0001-91",
    municipio: "Caucaia",
    setor: "Comércio",
    porte: "ME",
    naturezaDespesa: "Material de Consumo",
    valorRelacionado: 87300,
  },
  {
    id: "11",
    razaoSocial: "Maracanaú Tecnologia LTDA",
    nomeFantasia: "Maracanaú Tech",
    cnpj: "11.345.678/0001-12",
    municipio: "Maracanaú",
    setor: "Tecnologia",
    porte: "ME",
    naturezaDespesa: "Serviços de TIC - Pessoa Jurídica",
    valorRelacionado: 92750,
  },
  {
    id: "12",
    razaoSocial: "Restaurante Sabor Cearense LTDA",
    nomeFantasia: "Sabor Cearense",
    cnpj: "22.456.789/0001-23",
    municipio: "Fortaleza",
    setor: "Alimentação",
    porte: "ME",
    naturezaDespesa: "Material de Consumo",
    valorRelacionado: 56800,
  },
  {
    id: "13",
    razaoSocial: "Crato Soluções Empresariais LTDA",
    nomeFantasia: "Crato Soluções",
    cnpj: "33.567.890/0001-34",
    municipio: "Crato",
    setor: "Serviços",
    porte: "ME",
    naturezaDespesa: "Serviços de Consultoria",
    valorRelacionado: 105400,
  },
  {
    id: "14",
    razaoSocial: "Norte Ceará Equipamentos LTDA",
    nomeFantasia: "Norte Ceará Equipamentos",
    cnpj: "44.678.901/0001-45",
    municipio: "Sobral",
    setor: "Comércio",
    porte: "EPP",
    naturezaDespesa: "Equipamentos e Material Permanente",
    valorRelacionado: 198700,
  },
  {
    id: "15",
    razaoSocial: "Quixadá Engenharia LTDA",
    nomeFantasia: "Quixadá Engenharia",
    cnpj: "55.789.012/0001-56",
    municipio: "Quixadá",
    setor: "Construção",
    porte: "EPP",
    naturezaDespesa: "Obras e Instalações",
    valorRelacionado: 246300,
  },
  {
    id: "16",
    razaoSocial: "Iguatu Informática LTDA",
    nomeFantasia: "Iguatu Informática",
    cnpj: "66.890.123/0001-67",
    municipio: "Iguatu",
    setor: "Tecnologia",
    porte: "ME",
    naturezaDespesa: "Serviços de TIC - Pessoa Jurídica",
    valorRelacionado: 73400,
  },
  {
    id: "17",
    razaoSocial: "Aquiraz Alimentação LTDA",
    nomeFantasia: "Aquiraz Alimentação",
    cnpj: "77.901.234/0001-78",
    municipio: "Aquiraz",
    setor: "Alimentação",
    porte: "ME",
    naturezaDespesa: "Material de Consumo",
    valorRelacionado: 69500,
  },
  {
    id: "18",
    razaoSocial: "Itapipoca Comércio e Distribuição LTDA",
    nomeFantasia: "Itapipoca Distribuidora",
    cnpj: "88.012.345/0001-89",
    municipio: "Itapipoca",
    setor: "Comércio",
    porte: "EPP",
    naturezaDespesa: "Material de Consumo",
    valorRelacionado: 157800,
  },
  {
    id: "19",
    razaoSocial: "Aracati Serviços Gerais LTDA",
    nomeFantasia: "Aracati Serviços",
    cnpj: "99.123.456/0001-90",
    municipio: "Aracati",
    setor: "Serviços",
    porte: "ME",
    naturezaDespesa:
      "Outros Serviços de Terceiros - Pessoa Jurídica",
    valorRelacionado: 81400,
  },
  {
    id: "20",
    razaoSocial: "Russas Consultoria Empresarial LTDA",
    nomeFantasia: "Russas Consultoria",
    cnpj: "15.234.567/0001-11",
    municipio: "Russas",
    setor: "Serviços",
    porte: "ME",
    naturezaDespesa: "Serviços de Consultoria",
    valorRelacionado: 62900,
  },
  {
    id: "21",
    razaoSocial: "Horizonte Obras LTDA",
    nomeFantasia: "Horizonte Obras",
    cnpj: "26.345.678/0001-22",
    municipio: "Horizonte",
    setor: "Construção",
    porte: "EPP",
    naturezaDespesa: "Obras e Instalações",
    valorRelacionado: 278900,
  },
  {
    id: "22",
    razaoSocial: "Eusébio Sistemas LTDA",
    nomeFantasia: "Eusébio Sistemas",
    cnpj: "37.456.789/0001-33",
    municipio: "Eusébio",
    setor: "Tecnologia",
    porte: "EPP",
    naturezaDespesa: "Serviços de TIC - Pessoa Jurídica",
    valorRelacionado: 186400,
  },
  {
    id: "23",
    razaoSocial: "Canindé Comercial LTDA",
    nomeFantasia: "Canindé Comercial",
    cnpj: "48.567.890/0001-44",
    municipio: "Canindé",
    setor: "Comércio",
    porte: "ME",
    naturezaDespesa: "Material de Consumo",
    valorRelacionado: 53700,
  },
  {
    id: "24",
    razaoSocial: "Tianguá Refeições LTDA",
    nomeFantasia: "Tianguá Refeições",
    cnpj: "59.678.901/0001-55",
    municipio: "Tianguá",
    setor: "Alimentação",
    porte: "ME",
    naturezaDespesa: "Material de Consumo",
    valorRelacionado: 44600,
  },
  {
    id: "25",
    razaoSocial: "Crateús Equipamentos LTDA",
    nomeFantasia: "Crateús Equipamentos",
    cnpj: "60.789.012/0001-66",
    municipio: "Crateús",
    setor: "Comércio",
    porte: "EPP",
    naturezaDespesa: "Equipamentos e Material Permanente",
    valorRelacionado: 169300,
  },
  {
    id: "26",
    razaoSocial: "Fortaleza Gestão Empresarial LTDA",
    nomeFantasia: "Fortaleza Gestão",
    cnpj: "71.890.123/0001-77",
    municipio: "Fortaleza",
    setor: "Serviços",
    porte: "EPP",
    naturezaDespesa: "Serviços de Consultoria",
    valorRelacionado: 224800,
  },
  {
    id: "27",
    razaoSocial: "Cariri Distribuição LTDA",
    nomeFantasia: "Cariri Distribuição",
    cnpj: "82.901.234/0001-88",
    municipio: "Juazeiro do Norte",
    setor: "Comércio",
    porte: "ME",
    naturezaDespesa:
      "Material, Bem ou Serviço para Distribuição Gratuita",
    valorRelacionado: 118600,
  },
  {
    id: "28",
    razaoSocial: "Sobral Tecnologia e Dados LTDA",
    nomeFantasia: "Sobral Tech",
    cnpj: "93.012.345/0001-99",
    municipio: "Sobral",
    setor: "Tecnologia",
    porte: "EPP",
    naturezaDespesa: "Serviços de TIC - Pessoa Jurídica",
    valorRelacionado: 204500,
  },
  {
    id: "29",
    razaoSocial: "Maracanaú Engenharia LTDA",
    nomeFantasia: "Maracanaú Engenharia",
    cnpj: "14.123.456/0001-01",
    municipio: "Maracanaú",
    setor: "Construção",
    porte: "EPP",
    naturezaDespesa: "Obras e Instalações",
    valorRelacionado: 312400,
  },
  {
    id: "30",
    razaoSocial: "Caucaia Alimentação e Eventos LTDA",
    nomeFantasia: "Caucaia Alimentação",
    cnpj: "25.234.567/0001-12",
    municipio: "Caucaia",
    setor: "Alimentação",
    porte: "ME",
    naturezaDespesa:
      "Outros Serviços de Terceiros - Pessoa Jurídica",
    valorRelacionado: 94600,
  },
];

export const empresasMock: Empresa[] = empresasBase.map(
  (empresa, index) => {
    const coordenadas =
      coordenadasMunicipios[empresa.municipio];

    if (!coordenadas) {
      return {
        ...empresa,
        latitude: -5.2,
        longitude: -39.5,
      };
    }

    const deslocamento = (index % 5) * 0.006;

    return {
      ...empresa,
      latitude:
        coordenadas.latitude + deslocamento,
      longitude:
        coordenadas.longitude + deslocamento,
    };
  },
);