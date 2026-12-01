import express from "express";
import { protegerRuta } from "../middleware/protegerRuta.js";
import { soloRol } from "../middleware/soloRol.js";
import { validarCatalogo, validarSede } from "./validaciones/sedeValidaciones.js";
import { validarCampos } from "../middleware/validarCampos.js";
import { actualizarSede, crearSede, eliminarSede, listarSedes, obtenerSede, subirImagenSede } from "../controllers/sedeController.js";
import { sedePropia } from "../middleware/sedePropia.js";
import { validarCancha } from "./validaciones/canchaValidaciones.js";
import { crearCancha } from "../controllers/canchaController.js";
import { subirImagen } from "../middleware/subirImagen.js";

const router = express.Router();

router.post("/", protegerRuta, soloRol("admin"), validarSede, validarCampos, crearSede);

router.get("/", validarCatalogo, validarCampos, listarSedes);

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

router.post(
  "/:id/canchas",
  protegerRuta,
  soloRol("admin"),
  sedePropia,
  validarCancha,
  validarCampos,
  crearCancha,
);

router.get("/:id", obtenerSede);

router.post("/:id/imagen", protegerRuta, soloRol("admin"), sedePropia, subirImagen.single("imagen"), subirImagenSede);



export default router;
