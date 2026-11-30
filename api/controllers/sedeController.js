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

// GET /api/admin/sedes (solo admin)
// Antes de llegar aquí ya pasaron: protegerRuta (401) → soloRol (403).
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

// PUT /api/sedes/:id (solo admin, dueño de la sede)
// Antes de llegar aquí ya pasaron: protegerRuta (401) → soloRol (403) → sedePropia (404/403) → validarSede + validarCampos (400).
const actualizarSede = async (req, res) => {
  const { nombre, direccion, ciudad, telefono, horaApertura, horaCierre } = req.body;

  req.sede.set({ nombre, direccion, ciudad, telefono: telefono || null, horaApertura, horaCierre });

  await req.sede.save();

  const sedeActualizada = await req.sede.reload();

  return res.status(200).json(sedeActualizada);
};

// DELETE /api/sedes/:id (solo admin, dueño de la sede)
// Antes de llegar aquí ya pasaron: protegerRuta (401) → soloRol (403) → sedePropia (404/403).
const eliminarSede = async (req, res) => {
  await req.sede.destroy();

  res.status(200).json({ mensaje: "Sede eliminada" });
};

export { crearSede, listarMisSedes, actualizarSede, eliminarSede };
