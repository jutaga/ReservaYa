import { body, query } from "express-validator";
import { ahoraColombia } from "../../helpers/fechas.js";
import { HORA } from "./sedeValidaciones.js";

const FECHA_NO_VALIDA = "Fecha no válida (AAAA-MM-DD)";


const reglaFecha = (ubicacion, campo, { permitirPasada = false } = {}) => {
  const regla = ubicacion(campo)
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
    .withMessage(FECHA_NO_VALIDA);

  if (permitirPasada) return regla;

  return regla
    .bail()
    .custom((fecha) => fecha >= ahoraColombia().fecha)
    .withMessage("La fecha ya pasó");
};

// Entero del body dentro de un rango. El custom de tipo va antes del isInt:
// si llega un array, isInt valida cada elemento y [2] pasaría.
// isInt rechaza decimales (1.5 → error) y toInt lo deja como número.
const reglaEntero = (campo, opciones, mensaje) =>
  body(campo)
    .exists({ values: "null" })
    .withMessage(mensaje)
    .bail()
    .custom((valor) => typeof valor === "string" || typeof valor === "number")
    .withMessage(mensaje)
    .bail()
    .isInt(opciones)
    .withMessage(mensaje)
    .toInt();

export const validarDisponibilidad = [reglaFecha(query, "fecha")];

// total, estado y usuarioId no se validan: no se leen del body (se calculan o salen de la sesión).
export const validarReserva = [
  reglaEntero("canchaId", { min: 1 }, "Cancha no válida"),

  reglaFecha(body, "fecha"),

  body("horaInicio")
    .exists({ values: "null" })
    .withMessage("La hora de inicio es obligatoria")
    .bail()
    .isString()
    .withMessage("Formato de hora HH:MM")
    .bail()
    .matches(HORA)
    .withMessage("Formato de hora HH:MM"),

  reglaEntero("horas", { min: 1, max: 3 }, "Puedes reservar de 1 a 3 horas"),
];

export const validarMisReservas = [
  query("tipo")
    .optional()
    .custom((valor) => typeof valor === "string")
    .withMessage("Tipo no válido")
    .bail()
    .isIn(["proximas", "pasadas"])
    .withMessage("Tipo no válido"),
];

export const validarReservasAdmin = [
  reglaFecha(query, "fecha", { permitirPasada: true }),

  query("sedeId")
    .optional({ values: "falsy" })
    .isString()
    .withMessage("Sede no válida")
    .bail()
    .isInt({ min: 1 })
    .withMessage("Sede no válida")
    .toInt(),
];
