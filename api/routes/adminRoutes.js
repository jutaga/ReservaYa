import express from "express";
import { protegerRuta } from "../middleware/protegerRuta.js";
import { soloRol } from "../middleware/soloRol.js";
import { listarMisSedes } from "../controllers/sedeController.js";
import { validarReservasAdmin } from "./validaciones/reservaValidaciones.js";
import { validarCampos } from "../middleware/validarCampos.js";
import { reservasDeMisSedes } from "../controllers/reservaController.js";

const router = express.Router();

router.use(protegerRuta, soloRol("admin"));

router.get("/sedes", listarMisSedes);

router.get("/reservas", validarReservasAdmin, validarCampos, reservasDeMisSedes);

export default router;
