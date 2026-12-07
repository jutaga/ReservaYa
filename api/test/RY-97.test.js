// RY-97: POST /api/reservas envía el email después de guardar, y un fallo del email no rompe la reserva.
// nodemailer.createTransport se sustituye por uno falso: así se ve el email y se fuerza el fallo.
import { describe, test, before, after, beforeEach, mock } from "node:test";
import assert from "node:assert/strict";
import nodemailer from "nodemailer";
import { Reserva } from "../models/index.js";
import { ahoraColombia } from "../helpers/fechas.js";
import {
  limpiarBD,
  cerrarBD,
  crearUsuario,
  crearAdmin,
  agenteDe,
  crearSede,
  crearCancha,
} from "./helpers.js";

before(limpiarBD);
after(() => {
  mock.restoreAll();
  return cerrarBD();
});

const masDias = (fecha, n) =>
  new Date(Date.parse(fecha) + n * 86_400_000).toISOString().slice(0, 10);
const MANANA = masDias(ahoraColombia().fecha, 1);
const unTick = () => new Promise((ok) => setImmediate(ok));

let enviados = [];
let fallar = false;
mock.method(nodemailer, "createTransport", () => ({
  sendMail: async (mensaje) => {
    if (fallar) throw new Error("SMTP caído (simulado)");
    enviados.push(mensaje);
    return { messageId: "falso" };
  },
}));

describe("Email de confirmación de la reserva", () => {
  let cliente, agente, cancha;
  before(async () => {
    cliente = await crearUsuario({ nombre: "Ana Test", email: "ana.reserva@ejemplo.test" });
    agente = await agenteDe(cliente);
    const sede = await crearSede(await crearAdmin(), {
      nombre: "Club Los Pinos",
      direccion: "Calle 10 # 20-30",
      horaApertura: "08:00",
      horaCierre: "22:00",
    });
    cancha = await crearCancha(sede, { nombre: "Cancha 1", precioHora: "90000.00" });
  });
  beforeEach(() => {
    enviados = [];
    fallar = false;
  });
  const reservar = (datos) =>
    agente.post("/api/reservas").send({ canchaId: cancha.id, fecha: MANANA, ...datos });

  test("tras un 201 se envía un email al cliente con los datos de la reserva", async () => {
    const res = await reservar({ horaInicio: "19:00", horas: 2 });
    assert.equal(res.status, 201);
    await unTick();
    assert.equal(enviados.length, 1);
    const [email] = enviados;
    assert.equal(email.to, "ana.reserva@ejemplo.test");
    assert.equal(email.subject, "Tu reserva en Club Los Pinos está confirmada");
    for (const parte of [
      "Ana Test",
      "Club Los Pinos",
      "Calle 10 # 20-30",
      "Cancha 1",
      "19:00",
      "21:00",
      "180.000",
      "/mis-reservas",
    ]) {
      assert.ok(email.text.includes(parte), `falta "${parte}" en el email`);
    }
  });

  test("con 409, 400 o 404 no se envía nada", async () => {
    assert.equal((await reservar({ horaInicio: "19:00", horas: 1 })).status, 409);
    assert.equal((await reservar({ horaInicio: "07:00", horas: 1 })).status, 400);
    const res404 = await agente
      .post("/api/reservas")
      .send({ canchaId: 99999, fecha: MANANA, horaInicio: "10:00", horas: 1 });
    assert.equal(res404.status, 404);
    await unTick();
    assert.equal(enviados.length, 0);
  });

  test("si el envío falla: 201, la reserva queda guardada y el error sale en la consola", async () => {
    fallar = true;
    const errores = mock.method(console, "error", () => {});
    try {
      const res = await reservar({ horaInicio: "10:00", horas: 1 });
      assert.equal(res.status, 201);
      await unTick();
      assert.ok(await Reserva.findByPk(res.body.id), "la reserva no se perdió");
      assert.ok(
        errores.mock.calls.some((c) =>
          c.arguments.some((a) => String(a?.message ?? a).includes("SMTP caído")),
        ),
        "el error del email no se registró en la consola",
      );
    } finally {
      errores.mock.restore();
    }
  });
});
