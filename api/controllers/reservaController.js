import { matchedData } from "express-validator";
import { Cancha, Sede } from "../models/index.js";

export const disponibilidad = async (req, res) => {
  if (!/^\d+$/.test(req.params.id)) return res.status(404).json({ error: "Cancha no encontrada" });

  const cancha = await Cancha.findByPk(req.params.id, { include: Sede });

  if (!cancha || !cancha.activa) return res.status(404).json({ error: "Cancha no encontrada" });

  const { fecha, horas } = matchedData(req);

  return res.status(200).json({ fecha, horas });
};
