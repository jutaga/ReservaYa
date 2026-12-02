// RY-92: bloques libres y ocupados de GET /api/canchas/:id/disponibilidad
import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import db from "../config/db.js";
import { Reserva } from "../models/index.js";
import { aMinutos, ahoraColombia } from "../helpers/fechas.js";
import {
  app,
  request,
  limpiarBD,
  cerrarBD,
  crearUsuario,
  crearAdmin,
  crearSede,
  crearCancha,
} from "./helpers.js";

before(limpiarBD);
after(cerrarBD);

const masDias = (fecha, n) =>
  new Date(Date.parse(fecha) + n * 86_400_000).toISOString().slice(0, 10);
const MANANA = masDias(ahoraColombia().fecha, 1);
const disp = async (cancha, fecha = MANANA) => {
  const res = await request(app).get(`/api/canchas/${cancha.id}/disponibilidad?fecha=${fecha}`);
  assert.equal(res.status, 200);
  return res.body;
};
const libre = (body, inicio) => body.horas.find((h) => h.inicio === inicio)?.libre;

describe("Bloques de disponibilidad", () => {
  let admin, cliente, sede;
  before(async () => {
    admin = await crearAdmin();
    cliente = await crearUsuario();
    sede = await crearSede(admin, { horaApertura: "08:00", horaCierre: "22:00" });
  });
  const reservar = (cancha, horaInicio, horaFin, extra = {}) =>
    Reserva.create({
      canchaId: cancha.id,
      usuarioId: cliente.id,
      fecha: MANANA,
      horaInicio,
      horaFin,
      total: "1.00",
      ...extra,
    });

  test("sede de 08:00 a 22:00 sin reservas → 14 bloques de 1 h, todos libres", async () => {
    const body = await disp(await crearCancha(sede));
    assert.equal(body.fecha, MANANA);
    assert.equal(body.horas.length, 14);
    assert.deepEqual(body.horas[0], { inicio: "08:00", fin: "09:00", libre: true });
    assert.deepEqual(body.horas.at(-1), { inicio: "21:00", fin: "22:00", libre: true });
    assert.ok(body.horas.every((h) => h.libre));
  });

  test("una reserva de 19:00 a 21:00 ocupa 19 y 20, pero no 18 ni 21 (solo tocan el borde)", async () => {
    const cancha = await crearCancha(sede);
    await reservar(cancha, "19:00", "21:00");
    const body = await disp(cancha);
    assert.equal(libre(body, "18:00"), true);
    assert.equal(libre(body, "19:00"), false);
    assert.equal(libre(body, "20:00"), false);
    assert.equal(libre(body, "21:00"), true);
    assert.equal(body.horas.filter((h) => !h.libre).length, 2);
  });

  test("una reserva cancelada no ocupa nada", async () => {
    const cancha = await crearCancha(sede);
    await reservar(cancha, "19:00", "21:00", { estado: "cancelada" });
    assert.ok((await disp(cancha)).horas.every((h) => h.libre));
  });

  test("las reservas de otra cancha u otro día no afectan", async () => {
    const cancha = await crearCancha(sede);
    const otra = await crearCancha(sede);
    await reservar(otra, "10:00", "12:00");
    await reservar(cancha, "10:00", "12:00", { fecha: masDias(MANANA, 1) });
    assert.ok((await disp(cancha)).horas.every((h) => h.libre));
  });

  test("hoy: los bloques que ya empezaron salen ocupados y los demás libres", async () => {
    const tempranera = await crearSede(admin, { horaApertura: "00:00", horaCierre: "23:00" });
    const cancha = await crearCancha(tempranera);
    const { fecha: hoy, minutos } = ahoraColombia();
    const body = await disp(cancha, hoy);
    assert.equal(body.horas.length, 23);
    for (const h of body.horas) {
      assert.equal(
        h.libre,
        aMinutos(h.inicio) > minutos,
        `${h.inicio} a las ${Math.floor(minutos / 60)}:${minutos % 60}`,
      );
    }
  });

  test("sede de 07:30 a 22:00 → de 07:30–08:30 a 20:30–21:30 (el último bloque no se pasa del cierre)", async () => {
    const media = await crearSede(admin, { horaApertura: "07:30", horaCierre: "22:00" });
    const body = await disp(await crearCancha(media));
    assert.deepEqual(body.horas[0], { inicio: "07:30", fin: "08:30", libre: true });
    assert.deepEqual(body.horas.at(-1), { inicio: "20:30", fin: "21:30", libre: true });
    assert.equal(body.horas.length, 14);
  });

  test("una sola consulta de reservas por petición (sin N+1)", async () => {
    const cancha = await crearCancha(sede);
    await reservar(cancha, "09:00", "10:00");
    await reservar(cancha, "15:00", "17:00");
    const sql = [];
    const anterior = db.options.logging;
    db.options.logging = (s) => sql.push(s);
    try {
      await disp(cancha);
    } finally {
      db.options.logging = anterior;
    }
    const deReservas = sql.filter((s) => /FROM `reservas`/i.test(s));
    assert.equal(deReservas.length, 1, `consultas a reservas: ${deReservas.length}`);
  });
});
