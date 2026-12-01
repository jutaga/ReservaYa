import path from "path";
import { Cancha, Sede, Usuario } from "../models/index.js";
import { unlink } from "fs/promises";
import { Op } from "sequelize";
import { matchedData } from "express-validator";

// Recibe la URL guardada en la BD ("/uploads/abc.png") y borra ese archivo del disco.
const borrarImagen = async (url) => {
  if (!url) return; // la sede no tenía foto: nada que borrar

  // controllers/ → ".." → api/ → uploads/abc.png
  const ruta = path.join(import.meta.dirname, "..", url);

  try {
    await unlink(ruta);
  } catch (err) {
    if (err.code !== "ENOENT") throw err; // ENOENT = el archivo ya no existía, se ignora
  }
};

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

  await borrarImagen(req.sede.imagen);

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

const subirImagenSede = async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "No se envió ninguna imagen" });

  const anteriorImagen = req.sede.imagen;

  req.sede.imagen = "/uploads/" + req.file.filename;

  await req.sede.save();

  await borrarImagen(anteriorImagen);

  return res.status(200).json({ imagen: req.sede.imagen });
};

const listarSedes = async (req, res) => {
  const { ciudad, q, deporte, pagina = 1, limite = 10 } = matchedData(req);

  const where = {};

  if (ciudad) where.ciudad = ciudad;

  if (q) where.nombre = { [Op.like]: `%${q}%` };

  const include = [
    {
      model: Cancha,
      where: { activa: true },
      required: true,
      attributes: [],
    },
  ];

  if (deporte) include[0].where.deporte = deporte;

  const offset = (pagina - 1) * limite;

  const { count, rows } = await Sede.findAndCountAll({
    where,
    include,
    order: [
      ["nombre", "ASC"],
      ["id", "ASC"],
    ],
    limit: limite,
    distinct: true,
    offset,
    attributes: ["id", "nombre", "ciudad", "imagen"],
  });

  const ids = rows.map((s) => s.id);

  const canchas = await Cancha.findAll({
    where: { sedeId: ids, activa: true },
    attributes: ["sedeId", "deporte", "precioHora"],
  });

  const sedes = rows.map((sede) => {
    const suyas = canchas.filter((c) => c.sedeId === sede.id);

    const deportes = [...new Set(suyas.map((c) => c.deporte))];

    const precioDesde = Math.min(...suyas.map((c) => Number(c.precioHora))).toFixed(2);

    return { ...sede.toJSON(), deportes, precioDesde };
  });

  return res.status(200).json({
    sedes,
    total: count,
    pagina,
    paginas: Math.ceil(count / limite),
  });
};

export {
  crearSede,
  listarMisSedes,
  actualizarSede,
  eliminarSede,
  obtenerSede,
  subirImagenSede,
  listarSedes,
};
