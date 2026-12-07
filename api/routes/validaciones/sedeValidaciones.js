import { body, query } from "express-validator";
import { DEPORTES } from "../../models/Cancha.js";

// HH:MM en 24 horas, siempre con dos dígitos (por eso se pueden comparar como texto)
export const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

// ── Reglas compartidas ─────────────────────────────────────────────
// Texto obligatorio: existe, es texto, trim, no vacío y con máximo de caracteres.
// etiqueta lleva el artículo ("El nombre", "La dirección") para que el mensaje
// concuerde: "El nombre es obligatorio" / "La dirección es obligatoria".
export const reglaTextoObligatorio = (campo, etiqueta, max) => {
  const obligatorio = `${etiqueta} es ${etiqueta.startsWith("La ") ? "obligatoria" : "obligatorio"}`;

  return body(campo)
    .exists({ values: "null" })
    .withMessage(obligatorio)
    .bail()
    .isString()
    .withMessage(`${etiqueta} debe ser texto`)
    .bail()
    .trim()
    .notEmpty()
    .withMessage(obligatorio)
    .bail()
    .isLength({ max })
    .withMessage(`Máximo ${max} caracteres`);
};

const reglaHora = (campo) => {
  const mensaje = campo === "horaApertura" ? "hora de apertura" : "hora de cierre";

  return body(campo)
    .exists({ values: "null" })
    .withMessage(`La ${mensaje} es obligatoria`)
    .bail()
    .isString()
    .withMessage("Formato de hora no válido")
    .bail()
    .matches(HORA)
    .withMessage("Formato de hora HH:MM");
};

// ── Sede ───────────────────────────────────────────────────────────
// Los máximos coinciden con los STRING(n) del modelo Sede.
export const validarSede = [
  reglaTextoObligatorio("nombre", "El nombre", 80),
  reglaTextoObligatorio("direccion", "La dirección", 120),
  reglaTextoObligatorio("ciudad", "La ciudad", 60),

  body("telefono")
    .optional({ values: "falsy" })
    .isString()
    .withMessage("Formato de teléfono no válido")
    .bail()
    .trim()
    .matches(/^\d{7,15}$/)
    .withMessage("El teléfono debe tener solo dígitos (entre 7 y 15)"),

  reglaHora("horaApertura"),
  reglaHora("horaCierre")
    .bail()
    .custom(
      (cierre, { req }) => !HORA.test(req.body.horaApertura) || cierre > req.body.horaApertura,
    )
    .withMessage("La hora de cierre debe ser después de la de apertura"),
];

export const validarCatalogo = [
  query("ciudad")
    .optional({ values: "falsy" })
    .isString()
    .withMessage("La ciudad debe ser texto")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("La ciudad no puede estar vacía")
    .bail()
    .isLength({ max: 60 })
    .withMessage("Máximo 60 caracteres"),

  query("q")
    .optional({ values: "falsy" })
    .isString()
    .withMessage("El nombre debe ser texto")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("El nombre no puede estar vacío")
    .bail()
    .isLength({ max: 80 })
    .withMessage("Máximo 80 caracteres"),

  query("deporte")
    .optional({ values: "falsy" })
    .isString()
    .withMessage("El deporte debe ser texto")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("El deporte no puede estar vacío")
    .bail()
    .isIn(DEPORTES)
    .withMessage(`Deporte no válido`),

  query("pagina")
    .optional({ values: "falsy" })
    .isString()
    .withMessage("La página debe ser un número entero entre 1 y 10000")
    .bail()
    .isInt({ min: 1, max: 10000 })
    .withMessage("La página debe ser un número entero entre 1 y 10000")
    .toInt(),

  query("limite")
    .optional({ values: "falsy" })
    .isString()
    .withMessage("El límite debe ser un número entero entre 1 y 50")
    .bail()
    .isInt({ min: 1, max: 50 })
    .withMessage("El límite debe ser un número entero entre 1 y 50")
    .toInt(),
];
