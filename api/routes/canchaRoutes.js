import express from "express";
import { protegerRuta } from "../middleware/protegerRuta.js";
import { soloRol } from "../middleware/soloRol.js";
import { canchaPropia } from "../middleware/canchaPropia.js";
import { validarCancha } from "./validaciones/canchaValidaciones.js";
import { validarCampos } from "../middleware/validarCampos.js";
import { actualizarCancha, eliminarCancha } from "../controllers/canchaController.js";

const router = express.Router();

router.put(
  "/:id",
  protegerRuta,
  soloRol("admin"),
  canchaPropia,
  validarCancha,
  validarCampos,
  actualizarCancha,
);

router.delete("/:id", protegerRuta, soloRol("admin"), canchaPropia, eliminarCancha);

export default router;
