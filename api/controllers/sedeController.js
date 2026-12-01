import { Cancha, Sede, Usuario } from "../models/index.js";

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
    include: [
      {
        model: Cancha,
        required: false,
      },
    ],
    order: [
      ["id", "DESC"],
      ["createdAt", "DESC"],
      [Cancha, "nombre", "ASC"],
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

const obtenerSede = async (req, res) => {
  const sedeId = req.params.id;

  if (!/^\d+$/.test(sedeId)) return res.status(404).json({ error: "Sede no encontrada" });

  const sede = await Sede.findByPk(sedeId, {
    attributes: { exclude: ["usuarioId"] },
    include: [
      {
        model: Cancha,
        where: { activa: true },
        required: false,
        attributes: ["id", "nombre", "deporte", "superficie", "precioHora"],
      },
      { model: Usuario, attributes: ["nombre"] },
    ],
    order: [[Cancha, "nombre", "ASC"]],
  });

  if (!sede) return res.status(404).json({ error: "Sede no encontrada" });

  return res.status(200).json(sede);
};

export { crearSede, listarMisSedes, actualizarSede, eliminarSede, obtenerSede };
