// RY-99: PATCH /api/reservas/:id/cancelar (hasta 2 h antes)
import { describe, test, before, after, afterEach, mock } from "node:test";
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

describe("PATCH /api/reservas/:id/cancelar", () => {
  let cliente, agente, otroAgente, cancha;
  before(async () => {
    cliente = await crearUsuario();
    agente = await agenteDe(cliente);
    otroAgente = await agenteDe(await crearUsuario());
    cancha = await crearCancha(
      await crearSede(await crearAdmin(), { horaApertura: "00:00", horaCierre: "23:00" }),
    );
  });
  afterEach(() => mock.timers.reset());

  const nueva = (fecha, horaInicio, extra = {}) =>
    Reserva.create({
      canchaId: cancha.id,
      usuarioId: cliente.id,
      fecha,
      horaInicio,
      horaFin: horaInicio,
      total: "90000.00",
      ...extra,
    });
  const cancelar = (id, a = agente) => a.patch(`/api/reservas/${id}/cancelar`);

  // Congela el reloj en el minuto actual y crea una reserva que empieza dentro de `minutos`
  // (negativo: ya empezó). Así el límite de 120 no depende de en qué segundo corre el test.
  const reservaDentroDe = async (minutos) => {
    mock.timers.reset(); // suelta el reloj anterior antes de congelarlo otra vez
    mock.timers.enable({ apis: ["Date"], now: Math.floor(Date.now() / 60_000) * 60_000 + 1_000 });
    const ahora = ahoraColombia();
    const total = ahora.minutos + minutos;
    const dias = Math.floor(total / 1440);
    const minutoDelDia = ((total % 1440) + 1440) % 1440;
    return nueva(masDias(ahora.fecha, dias), aHora(minutoDelDia));
  };

  test("mi reserva de mañana → 200 cancelada, y su horario vuelve a salir libre", async () => {
    const manana = masDias(ahoraColombia().fecha, 1);
    const r = await nueva(manana, "19:00", { horaFin: "21:00" });
    const antes = await request(app).get(
      `/api/canchas/${cancha.id}/disponibilidad?fecha=${manana}`,
    );
    assert.equal(antes.body.horas.find((h) => h.inicio === "19:00").libre, false);

    const res = await cancelar(r.id);
    assert.equal(res.status, 200);
    assert.equal(res.body.estado, "cancelada");
    assert.equal(res.body.id, r.id);
    assert.equal(res.body.horaInicio, "19:00");
    assert.equal(res.body.usuarioId, undefined);
    assert.equal((await Reserva.findByPk(r.id)).estado, "cancelada", "se guardó en la BD");

    const despues = await request(app).get(
      `/api/canchas/${cancha.id}/disponibilidad?fecha=${manana}`,
    );
    assert.equal(despues.body.horas.find((h) => h.inicio === "19:00").libre, true);
    assert.equal(despues.body.horas.find((h) => h.inicio === "20:00").libre, true);
  });

  test("cancelarla otra vez → 409 'La reserva ya está cancelada'", async () => {
    const r = await nueva(masDias(ahoraColombia().fecha, 2), "10:00", { estado: "cancelada" });
    const res = await cancelar(r.id);
    assert.equal(res.status, 409);
    assert.equal(res.body.error, "La reserva ya está cancelada");
  });

  test("la reserva de otro cliente → 403 y sigue confirmada", async () => {
    const r = await nueva(masDias(ahoraColombia().fecha, 2), "11:00");
    assert.equal((await cancelar(r.id, otroAgente)).status, 403);
    assert.equal((await Reserva.findByPk(r.id)).estado, "confirmada");
  });

  test("inexistente o id no numérico → 404", async () => {
    for (const id of ["99999", "abc", "1.5"]) {
      const res = await cancelar(id);
      assert.equal(res.status, 404, id);
      assert.equal(res.body.error, "Reserva no encontrada");
    }
  });

  test("faltan 3 h → 200; exactamente 2 h → 200", async () => {
    assert.equal((await cancelar((await reservaDentroDe(180)).id)).status, 200);
    assert.equal((await cancelar((await reservaDentroDe(120)).id)).status, 200);
  });

  test("faltan 1 h 59 min, 1 h, ya empezó o es de ayer → 409 'Solo puedes cancelar hasta 2 horas antes'", async () => {
    for (const minutos of [119, 60, -30, -1440]) {
      const r = await reservaDentroDe(minutos);
      const res = await cancelar(r.id);
      assert.equal(res.status, 409, `${minutos} min`);
      assert.equal(res.body.error, "Solo puedes cancelar hasta 2 horas antes");
      assert.equal((await Reserva.findByPk(r.id)).estado, "confirmada", `${minutos} min`);
      mock.timers.reset();
    }
  });

  test("sin sesión → 401; con sesión de admin → 403", async () => {
    const r = await nueva(masDias(ahoraColombia().fecha, 3), "09:00");
    assert.equal((await request(app).patch(`/api/reservas/${r.id}/cancelar`)).status, 401);
    const admin = await agenteDe(await crearAdmin());
    assert.equal((await cancelar(r.id, admin)).status, 403);
  });
});
