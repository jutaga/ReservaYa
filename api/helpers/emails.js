import nodemailer from "nodemailer";
import { plantillaConfirmarCuenta } from "./plantillas/confirmarCuenta.js";
import { plantillaOlvidePassword } from "./plantillas/olvidePassword.js";
import { plantillaReservaConfirmada } from "./plantillas/reservaConfirmada.js";

const REMITENTE = '"ReservaYa" <no-reply@reservaya.com>';

// En los tests (NODE_ENV=test) el email no sale: jsonTransport lo convierte en JSON y no se conecta
// a nadie, así `npm test` no gasta la cuota de Mailtrap.
const crearTransporte = () =>
  process.env.NODE_ENV === "test"
    ? nodemailer.createTransport({ jsonTransport: true })
    : nodemailer.createTransport({
        host: process.env.EMAIL_HOST,
        port: Number(process.env.EMAIL_PORT),
        auth: {
          user: process.env.EMAIL_USER,
          pass: process.env.EMAIL_PASS,
        },
      });

export const emailRegistro = async ({ nombre, email, token }) => {
  const enlace = `${process.env.FRONTEND_URL}/confirmar/${token}`;

  const { html, text } = plantillaConfirmarCuenta({ nombre, enlace });

  await crearTransporte().sendMail({
    from: REMITENTE,
    to: email,
    subject: "Confirma tu cuenta en ReservaYa",
    text,
    html,
  });
};

export const emailOlvidePassword = async ({ nombre, email, token }) => {
  const enlace = `${process.env.FRONTEND_URL}/reset-password/${token}`;

  const { html, text } = plantillaOlvidePassword({ nombre, enlace });

  await crearTransporte().sendMail({
    from: REMITENTE,
    to: email,
    subject: "Restablece tu contraseña de ReservaYa",
    text,
    html,
  });
};

export const emailReserva = async ({
  email,
  nombre,
  sede,
  direccion,
  cancha,
  fecha,
  horaInicio,
  horaFin,
  total,
}) => {
  const enlace = `${process.env.FRONTEND_URL}/mis-reservas`;

  const { html, text } = plantillaReservaConfirmada({
    nombre,
    sede,
    direccion,
    cancha,
    fecha,
    horaInicio,
    horaFin,
    total,
    enlace,
  });

  await crearTransporte().sendMail({
    from: REMITENTE,
    to: email,
    // El asunto es texto plano (no HTML): no hace falta escaparlo.
    subject: `Tu reserva en ${sede} está confirmada`,
    text,
    html,
  });
};
