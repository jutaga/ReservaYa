import { Cancha, Sede } from "../models/index.js";

export const canchaPropia = async (req, res, next) => {
  if (!/^\d+$/.test(req.params.id)) return res.status(404).json({ error: "Cancha no encontrada" });

  const id = Number(req.params.id);

  const cancha = await Cancha.findByPk(id, {
    include: Sede,
  });

  if (!cancha) return res.status(404).json({ error: "Cancha no encontrada" });

  if (cancha.sede.usuarioId !== req.usuario.id)
    return res.status(403).json({ error: "No tienes permiso para esta acción" });

  req.cancha = cancha;

  next();
};
