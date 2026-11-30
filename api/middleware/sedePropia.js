import { Sede } from "../models/index.js";

export const sedePropia = async (req, res, next) => {
  if (!/^\d+$/.test(req.params.id)) return res.status(404).json({ error: "Sede no encontrada" });

  const id = Number(req.params.id);

  const sede = await Sede.findByPk(id);
  if (!sede) return res.status(404).json({ error: "Sede no encontrada" });

  if (sede.usuarioId !== req.usuario.id)
    return res.status(403).json({ error: "No tienes permiso para esta acción" });

  req.sede = sede;

  next();
};
