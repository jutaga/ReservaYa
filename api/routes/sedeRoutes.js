import express from "express";
import { protegerRuta } from "../middleware/protegerRuta.js";
import { soloRol } from "../middleware/soloRol.js";
import { validarSede } from "./validaciones/sedeValidaciones.js";
import { validarCampos } from "../middleware/validarCampos.js";
import { crearSede } from "../controllers/sedeController.js";

const router = express.Router();

router.post("/", protegerRuta, soloRol("admin"), validarSede, validarCampos, crearSede);

export default router;
