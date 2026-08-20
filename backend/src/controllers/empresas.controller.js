const empresas = require("../data/empresas.mock");

const listarEmpresas = async (req, res) => {
  const { municipio, setor, porte, busca } = req.query;

  let resultado = empresas;

  if (municipio) {
    resultado = resultado.filter(
      (empresa) => empresa.municipio.toLowerCase() === municipio.toLowerCase(),
    );
  }

  if (setor) {
    resultado = resultado.filter(
      (empresa) => empresa.setor.toLowerCase() === setor.toLowerCase(),
    );
  }

  if (porte) {
    resultado = resultado.filter(
      (empresa) => empresa.porte.toLowerCase() === porte.toLowerCase(),
    );
  }

  if (busca) {
    resultado = resultado.filter((empresa) =>
      empresa.nomeFantasia.toLowerCase().includes(busca.toLowerCase()),
    );
  }

  return res.status(200).json({
    total: resultado.length,
    empresas: resultado,
  });
};

module.exports = {
  listarEmpresas,
};
