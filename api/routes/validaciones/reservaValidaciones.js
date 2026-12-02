import { query } from "express-validator";
import { ahoraColombia } from "../../helpers/fechas.js";

const FECHA_NO_VALIDA = "Fecha no válida (AAAA-MM-DD)";

const reglaFecha = (ubicacion, campo) =>
  ubicacion(campo)
    .exists({ values: "falsy" })
    .withMessage("La fecha es obligatoria")
    .bail()
    .isString()
    .withMessage(FECHA_NO_VALIDA)
    .bail()
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage(FECHA_NO_VALIDA)
    .bail()
    .isISO8601({ strict: true })
    .withMessage(FECHA_NO_VALIDA)
    .bail()
    .custom((fecha) => fecha >= ahoraColombia().fecha)
    .withMessage("La fecha ya pasó");

export const validarDisponibilidad = [reglaFecha(query, "fecha")];
