import { Sede } from "../models/index.js";

// POST /api/sedes (solo admin)
// Antes de llegar aquí ya pasaron: protegerRuta (401) → soloRol (403) → validarSede + validarCampos (400).
const crearSede = async (req, res) => {
  const { nombre, direccion, ciudad, telefono, horaApertura, horaCierre } = req.body;

  const sede = await Sede.create({
    nombre,
    direccion,
    ciudad,
    telefono: telefono || null,
    horaApertura,
    horaCierre,
    usuarioId: req.usuario.id,
  });

  await sede.reload();

  return res.status(201).json(sede);
};

const listarMisSedes = async (req, res) => {
  const usuarioId = req.usuario.id;

  const sedes = await Sede.findAll({
    where: {
      usuarioId,
    },
    order: [
      ["createdAt", "DESC"],
      ["id", "DESC"],
    ],
  });

  return res.status(200).json(sedes);
};

export { crearSede, listarMisSedes };
