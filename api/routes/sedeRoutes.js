import express from "express";
import { protegerRuta } from "../middleware/protegerRuta.js";
import { soloRol } from "../middleware/soloRol.js";
import { validarSede } from "./validaciones/sedeValidaciones.js";
import { validarCampos } from "../middleware/validarCampos.js";
import { actualizarSede, crearSede, eliminarSede } from "../controllers/sedeController.js";
import { sedePropia } from "../middleware/sedePropia.js";

const router = express.Router();

router.post("/", protegerRuta, soloRol("admin"), validarSede, validarCampos, crearSede);

router.put(
  "/:id",
  protegerRuta,
  soloRol("admin"),
  sedePropia,
  validarSede,
  validarCampos,
  actualizarSede,
);
router.delete("/:id", protegerRuta, soloRol("admin"), sedePropia, eliminarSede);

export default router;
