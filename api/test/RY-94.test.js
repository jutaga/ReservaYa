// RY-94: POST /api/reservas crea la reserva comprobando horario y solapes
import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { Reserva } from "../models/index.js";
import { ahoraColombia, aHora } from "../helpers/fechas.js";
import {
  app,
  request,
  limpiarBD,
  cerrarBD,
  crearUsuario,
  crearAdmin,
  agenteDe,
  crearSede,
  crearCancha,
} from "./helpers.js";

before(limpiarBD);
after(cerrarBD);

const masDias = (fecha, n) =>
  new Date(Date.parse(fecha) + n * 86_400_000).toISOString().slice(0, 10);
const MANANA = masDias(ahoraColombia().fecha, 1);

describe("POST /api/reservas", () => {
  let cliente, agente, otro, sede, cancha;
  before(async () => {
    cliente = await crearUsuario();
    agente = await agenteDe(cliente);
    otro = await crearUsuario();
    sede = await crearSede(await crearAdmin(), { horaApertura: "08:00", horaCierre: "22:00" });
    cancha = await crearCancha(sede, { precioHora: "90000.00" });
  });
  const reservar = (datos) =>
    agente.post("/api/reservas").send({ canchaId: cancha.id, fecha: MANANA, ...datos });

  test("reserva válida → 201 con horaFin y total calculados, en el formato del contrato", async () => {
    const res = await reservar({ horaInicio: "19:00", horas: 2 });
    assert.equal(res.status, 201);
    const { id, ...resto } = res.body;
    assert.ok(Number.isInteger(id));
    assert.deepEqual(resto, {
      canchaId: cancha.id,
      fecha: MANANA,
      horaInicio: "19:00",
      horaFin: "21:00",
      total: "180000.00",
      estado: "confirmada",
    });
    const enBD = await Reserva.findByPk(id);
    assert.equal(enBD.usuarioId, cliente.id, "la reserva es del usuario de la sesión");
  });

  test("total, estado y usuarioId del body se ignoran (mass assignment)", async () => {
    const res = await reservar({
      fecha: masDias(MANANA, 1),
      horaInicio: "10:00",
      horas: 1,
      total: 1,
      estado: "cancelada",
      usuarioId: otro.id,
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.total, "90000.00");
    assert.equal(res.body.estado, "confirmada");
    assert.equal((await Reserva.findByPk(res.body.id)).usuarioId, cliente.id);
  });

  test("el mismo turno otra vez → 409 'Ese horario ya está reservado'", async () => {
    const res = await reservar({ horaInicio: "19:00", horas: 2 });
    assert.equal(res.status, 409);
    assert.equal(res.body.error, "Ese horario ya está reservado");
  });

  test("turnos que pisan el de 19–21 aunque sea en parte → 409", async () => {
    for (const [horaInicio, horas] of [
      ["20:00", 1],
      ["18:00", 2],
      ["18:00", 3],
      ["19:00", 1],
    ]) {
      const res = await reservar({ horaInicio, horas });
      assert.equal(res.status, 409, `${horaInicio} ${horas} h`);
    }
  });

  test("turnos que solo tocan el borde → 201", async () => {
    assert.equal((await reservar({ horaInicio: "21:00", horas: 1 })).status, 201);
    assert.equal((await reservar({ horaInicio: "17:00", horas: 2 })).status, 201);
  });

  test("una reserva cancelada no bloquea el turno", async () => {
    const f = masDias(MANANA, 2);
    await Reserva.create({
      canchaId: cancha.id,
      usuarioId: otro.id,
      fecha: f,
      horaInicio: "12:00",
      horaFin: "13:00",
      total: "1.00",
      estado: "cancelada",
    });
    assert.equal((await reservar({ fecha: f, horaInicio: "12:00", horas: 1 })).status, 201);
  });

  test("antes de la apertura, después del cierre o fuera de bloque → 400 con { error }", async () => {
    const f = masDias(MANANA, 3);
    const casos = [
      ["07:00", 1, "La hora de inicio no es válida para esta sede"],
      ["08:30", 1, "La hora de inicio no es válida para esta sede"],
      ["21:00", 2, "El turno termina después del cierre"],
      ["22:00", 1, "El turno termina después del cierre"],
    ];
    for (const [horaInicio, horas, mensaje] of casos) {
      const res = await reservar({ fecha: f, horaInicio, horas });
      assert.equal(res.status, 400, `${horaInicio} ${horas} h`);
      assert.equal(res.body.error, mensaje, `${horaInicio} ${horas} h`);
    }
  });

  test("hoy, a una hora que ya empezó → 400 'Esa hora ya pasó'", async () => {
    const madrugadora = await crearCancha(
      await crearSede(await crearAdmin(), { horaApertura: "00:00", horaCierre: "23:00" }),
    );
    const { fecha, minutos } = ahoraColombia();
    const bloqueActual = aHora(Math.min(Math.floor(minutos / 60) * 60, 22 * 60));
    const res = await agente
      .post("/api/reservas")
      .send({ canchaId: madrugadora.id, fecha, horaInicio: bloqueActual, horas: 1 });
    assert.equal(res.status, 400);
    assert.equal(res.body.error, "Esa hora ya pasó");
  });

  test("cancha inactiva o inexistente → 404", async () => {
    const inactiva = await crearCancha(sede, { activa: false });
    for (const canchaId of [inactiva.id, 99999]) {
      const res = await agente
        .post("/api/reservas")
        .send({ canchaId, fecha: MANANA, horaInicio: "10:00", horas: 1 });
      assert.equal(res.status, 404, String(canchaId));
      assert.equal(res.body.error, "Cancha no encontrada");
    }
  });

  test("precio con centavos: 75000.50 × 3 h = 225001.50", async () => {
    const cara = await crearCancha(sede, { precioHora: "75000.50" });
    const res = await agente
      .post("/api/reservas")
      .send({ canchaId: cara.id, fecha: MANANA, horaInicio: "08:00", horas: 3 });
    assert.equal(res.status, 201);
    assert.equal(res.body.total, "225001.50");
  });

  test("la disponibilidad de ese día refleja lo reservado", async () => {
    const res = await request(app).get(`/api/canchas/${cancha.id}/disponibilidad?fecha=${MANANA}`);
    const ocupados = res.body.horas.filter((h) => !h.libre).map((h) => h.inicio);
    assert.deepEqual(ocupados, ["17:00", "18:00", "19:00", "20:00", "21:00"]);
  });
});
