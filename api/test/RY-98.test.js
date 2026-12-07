// RY-98: GET /api/reservas/mias?tipo=proximas|pasadas
import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { Reserva } from "../models/index.js";
import { aHora, ahoraColombia } from "../helpers/fechas.js";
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

describe("GET /api/reservas/mias", () => {
  let agente, ids, hoy;
  before(async () => {
    const ahora = ahoraColombia();
    hoy = ahora.fecha;
    const cliente = await crearUsuario();
    const otro = await crearUsuario();
    agente = await agenteDe(cliente);
    const sede = await crearSede(await crearAdmin(), {
      nombre: "Club Pinos",
      ciudad: "Cali",
      direccion: "Calle 1",
    });
    const cancha = await crearCancha(sede, { nombre: "Cancha A", deporte: "padel" });
    const nueva = (usuario, fecha, horaInicio, horaFin, extra = {}) =>
      Reserva.create({
        canchaId: cancha.id,
        usuarioId: usuario.id,
        fecha,
        horaInicio,
        horaFin,
        total: "1.00",
        ...extra,
      });
    // Se crean desordenadas a propósito: el orden lo tiene que poner la API
    const semana = await nueva(cliente, masDias(hoy, 7), "20:00", "21:00");
    const ayer = await nueva(cliente, masDias(hoy, -1), "19:00", "20:00");
    const manana18 = await nueva(cliente, masDias(hoy, 1), "18:00", "19:00", {
      estado: "cancelada",
    });
    const manana10 = await nueva(cliente, masDias(hoy, 1), "10:00", "11:00");
    const hace10 = await nueva(cliente, masDias(hoy, -10), "08:00", "09:00");
    // Hoy: una que termina más tarde (próxima) y otra que ya terminó justo ahora (pasada)
    const hoyLuego = await nueva(cliente, hoy, "00:00", "23:59");
    const hoyTerminada = await nueva(cliente, hoy, "00:00", aHora(ahora.minutos));
    await nueva(otro, masDias(hoy, 1), "12:00", "13:00");
    ids = { semana, ayer, manana18, manana10, hace10, hoyLuego, hoyTerminada };
    for (const k in ids) ids[k] = ids[k].id;
  });
  const pedir = (qs = "") => agente.get(`/api/reservas/mias${qs}`);

  test("sin tipo → solo las próximas (no terminadas), de la más cercana a la más lejana", async () => {
    const res = await pedir();
    assert.equal(res.status, 200);
    assert.deepEqual(
      res.body.map((r) => r.id),
      [ids.hoyLuego, ids.manana10, ids.manana18, ids.semana],
    );
  });

  test("?tipo=proximas da lo mismo", async () => {
    const res = await pedir("?tipo=proximas");
    assert.deepEqual(
      res.body.map((r) => r.id),
      [ids.hoyLuego, ids.manana10, ids.manana18, ids.semana],
    );
  });

  test("?tipo=pasadas → las terminadas, de la más reciente a la más antigua", async () => {
    const res = await pedir("?tipo=pasadas");
    assert.equal(res.status, 200);
    assert.deepEqual(
      res.body.map((r) => r.id),
      [ids.hoyTerminada, ids.ayer, ids.hace10],
    );
  });

  test("la cancelada sale en su grupo con estado 'cancelada'", async () => {
    const r = (await pedir()).body.find((x) => x.id === ids.manana18);
    assert.equal(r.estado, "cancelada");
  });

  test("cada reserva trae cancha y sede, horas HH:MM y nada de usuarioId ni timestamps", async () => {
    const r = (await pedir()).body.find((x) => x.id === ids.manana10);
    assert.equal(r.horaInicio, "10:00");
    assert.equal(r.horaFin, "11:00");
    assert.deepEqual(
      { id: r.cancha.id > 0, nombre: r.cancha.nombre, deporte: r.cancha.deporte },
      { id: true, nombre: "Cancha A", deporte: "padel" },
    );
    assert.deepEqual(
      {
        nombre: r.cancha.sede.nombre,
        ciudad: r.cancha.sede.ciudad,
        direccion: r.cancha.sede.direccion,
      },
      { nombre: "Club Pinos", ciudad: "Cali", direccion: "Calle 1" },
    );
    for (const campo of ["usuarioId", "createdAt", "updatedAt"]) {
      assert.equal(r[campo], undefined, `no debería salir ${campo}`);
    }
  });

  test("solo salen las del usuario de la sesión", async () => {
    const otro = await agenteDe(await crearUsuario());
    const res = await otro.get("/api/reservas/mias");
    assert.deepEqual(res.body, []);
    const mias = [...(await pedir()).body, ...(await pedir("?tipo=pasadas")).body];
    assert.equal(mias.length, Object.keys(ids).length);
  });

  test("tipo inválido o repetido → 400", async () => {
    for (const qs of ["?tipo=otra", "?tipo=proximas&tipo=pasadas", "?tipo="]) {
      const res = await pedir(qs);
      assert.equal(res.status, 400, qs);
      assert.ok(
        res.body.errores?.some((e) => e.campo === "tipo"),
        qs,
      );
    }
  });

  test("sin sesión → 401; con sesión de admin → 403", async () => {
    assert.equal((await request(app).get("/api/reservas/mias")).status, 401);
    const admin = await agenteDe(await crearAdmin());
    assert.equal((await admin.get("/api/reservas/mias")).status, 403);
  });
});
