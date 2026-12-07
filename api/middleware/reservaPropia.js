import { Reserva } from "../models/index.js";

export const reservaPropia = async (req, res, next) => {
  if (!/^\d+$/.test(req.params.id)) return res.status(404).json({ error: "Reserva no encontrada" });

  const id = Number(req.params.id);

  const reserva = await Reserva.findByPk(id);

  if (!reserva) {
    return res.status(404).json({ error: "Reserva no encontrada" });
  }

  if (reserva.usuarioId !== req.usuario.id) {
    return res.status(403).json({ error: "No tienes permiso para esta acción" });
  }

  req.reserva = reserva;

  next();
};
