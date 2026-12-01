import { body } from "express-validator";
import { DEPORTES } from "../../models/Cancha.js";
import { reglaTextoObligatorio } from "./sedeValidaciones.js";

const PRECIO_MAX = 99999999.99;

// ── Cancha ─────────────────────────────────────────────────────────
export const validarCancha = [
  reglaTextoObligatorio("nombre", "El nombre", 40),

  body("deporte")
    .exists({ values: "null" })
    .withMessage("El deporte es obligatorio")
    .bail()
    .isString()
    .withMessage("Deporte no válido")
    .bail()
    .isIn(DEPORTES)
    .withMessage("Deporte no válido"),

  body("superficie")
    .optional({ values: "falsy" })
    .isString()
    .withMessage("La superficie debe ser texto")
    .bail()
    .trim()
    .isLength({ max: 40 })
    .withMessage("Máximo 40 caracteres"),

  body("precioHora")
    .exists({ values: "null" })
    .withMessage("El precio es obligatorio")
    .bail()
    .custom((valor) => typeof valor === "string" || typeof valor === "number")
    .withMessage("El precio debe ser un número mayor que 0")
    .bail()
    .isFloat({ gt: 0 })
    .withMessage("El precio debe ser un número mayor que 0")
    .bail()
    .matches(/^\d+(\.\d{1,2})?$/)
    .withMessage("El precio puede tener como máximo 2 decimales")
    .bail()
    .isFloat({ max: PRECIO_MAX })
    .withMessage("El precio no puede pasar de 99999999.99"),

  body("activa").optional().isBoolean({ strict: true }).withMessage("Activa debe ser true o false"),
];
