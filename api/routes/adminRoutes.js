import express from "express";
import { protegerRuta } from "../middleware/protegerRuta.js";
import { soloRol } from "../middleware/soloRol.js";
import { listarMisSedes } from "../controllers/sedeController.js";

const router = express.Router();

router.use(protegerRuta, soloRol("admin"));

router.get("/sedes", listarMisSedes);

export default router;
