import { Cancha } from "../models/index.js";

const crearCancha = async (req, res) => {
  const { nombre, deporte, superficie, precioHora, activa } = req.body;

  const nuevaCancha = await Cancha.create({
    nombre,
    deporte,
    superficie: superficie || null,
    precioHora,
    activa,
    sedeId: req.sede.id,
  });

  await nuevaCancha.reload();

  res.status(201).json(nuevaCancha);
};

const actualizarCancha = async (req, res) => {
  const { nombre, deporte, superficie, precioHora, activa } = req.body;

  req.cancha.set({
    nombre,
    deporte,
    superficie: superficie || null,
    precioHora,
    activa: activa ?? true,
  });

  await req.cancha.save();

  const canchaActualizada = await req.cancha.reload();

  return res.status(200).json(canchaActualizada);
};

const eliminarCancha = async (req, res) => {
  await req.cancha.destroy();

  res.status(200).json({ mensaje: "Cancha eliminada" });
};



export { crearCancha, actualizarCancha, eliminarCancha };
