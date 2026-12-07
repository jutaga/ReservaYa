import express from "express";
import { protegerRuta } from "../middleware/protegerRuta.js";
import { soloRol } from "../middleware/soloRol.js";
import { validarReserva } from "./validaciones/reservaValidaciones.js";
import { validarCampos } from "../middleware/validarCampos.js";
import { crearReserva } from "../controllers/reservaController.js";

const router = express.Router();


router.post("/", protegerRuta, soloRol("cliente"), validarReserva, validarCampos, crearReserva)

export default router;
