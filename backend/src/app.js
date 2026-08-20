const express = require("express");
const cors = require("cors");

const empresasRoutes = require("./routes/empresas.routes");

const app = express();

// ==============================
// MIDDLEWARES
// ==============================

app.use(cors());
app.use(express.json());

// ==============================
// ROTAS
// ==============================

app.use("/api/empresas", empresasRoutes);

// ==============================
// HEALTH CHECK
// ==============================

app.get("/health", (req, res) => {
  return res.status(200).json({
    status: "ok",
    message: "API MPE Mapping funcionando",
  });
});

module.exports = app;