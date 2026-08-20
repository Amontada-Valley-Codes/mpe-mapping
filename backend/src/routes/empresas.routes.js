const express = require("express");

const {
  listarEmpresas,
} = require("../controllers/empresas.controller");

const router = express.Router();

router.get("/", listarEmpresas);

module.exports = router;