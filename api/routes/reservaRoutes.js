import express from "express";
import { protegerRuta } from "../middleware/protegerRuta.js";
import { soloRol } from "../middleware/soloRol.js";
import { validarMisReservas, validarReserva } from "./validaciones/reservaValidaciones.js";
import { validarCampos } from "../middleware/validarCampos.js";
import { cancelarReserva, crearReserva, misReservas } from "../controllers/reservaController.js";
import { reservaPropia } from "../middleware/reservaPropia.js";

const router = express.Router();


router.post("/", protegerRuta, soloRol("cliente"), validarReserva, validarCampos, crearReserva)

router.get("/mias", protegerRuta, soloRol("cliente"), validarMisReservas, validarCampos, misReservas)

router.patch("/:id/cancelar", protegerRuta, soloRol("cliente"), reservaPropia, cancelarReserva)

export default router;
