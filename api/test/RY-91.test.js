// RY-91: ruta GET /api/canchas/:id/disponibilidad, validación de la fecha y 404
import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { ahoraColombia } from "../helpers/fechas.js";
import {
  app,
  request,
  limpiarBD,
  cerrarBD,
  crearAdmin,
  crearSede,
  crearCancha,
} from "./helpers.js";

before(limpiarBD);
after(cerrarBD);

const masDias = (fecha, n) =>
  new Date(Date.parse(fecha) + n * 86_400_000).toISOString().slice(0, 10);
const hoy = () => ahoraColombia().fecha;
const disp = (id, qs) =>
  request(app).get(`/api/canchas/${id}/disponibilidad${qs === undefined ? "" : `?${qs}`}`);
const errorDe = (res, campo) => res.body.errores?.find((e) => e.campo === campo);

describe("GET /api/canchas/:id/disponibilidad", () => {
  let cancha, inactiva;
  before(async () => {
    const sede = await crearSede(await crearAdmin());
    cancha = await crearCancha(sede);
    inactiva = await crearCancha(sede, { activa: false });
  });

  test("sin fecha → 400 con el error en el campo fecha", async () => {
    const res = await disp(cancha.id);
    assert.equal(res.status, 400);
    assert.equal(errorDe(res, "fecha")?.mensaje, "La fecha es obligatoria");
  });

  test("formato inválido o fecha imposible → 400", async () => {
    for (const f of ["2026-13-40", "28-12-2026", "2030-02-30", "2030-1-5", "hoy"]) {
      const res = await disp(cancha.id, `fecha=${f}`);
      assert.equal(res.status, 400, f);
      assert.ok(errorDe(res, "fecha"), `${f}: falta el error de fecha`);
    }
  });

  test("fecha repetida en la query (llega como array) → 400", async () => {
    const f = masDias(hoy(), 1);
    assert.equal((await disp(cancha.id, `fecha=${f}&fecha=${f}`)).status, 400);
  });

  test("ayer → 400 'La fecha ya pasó'", async () => {
    const res = await disp(cancha.id, `fecha=${masDias(hoy(), -1)}`);
    assert.equal(res.status, 400);
    assert.equal(errorDe(res, "fecha")?.mensaje, "La fecha ya pasó");
  });

  test("hoy y mañana → 200 sin sesión, con la fecha pedida y horas como array", async () => {
    for (const f of [hoy(), masDias(hoy(), 1)]) {
      const res = await disp(cancha.id, `fecha=${f}`);
      assert.equal(res.status, 200, f);
      assert.equal(res.body.fecha, f, "la respuesta debe devolver la fecha consultada");
      assert.ok(Array.isArray(res.body.horas));
    }
  });

  test("id no numérico o inexistente → 404", async () => {
    const f = masDias(hoy(), 1);
    for (const id of ["abc", "99999", "1.5"]) {
      const res = await disp(id, `fecha=${f}`);
      assert.equal(res.status, 404, id);
      assert.equal(res.body.error, "Cancha no encontrada");
    }
  });

  test("cancha inactiva → 404 (para el público no existe)", async () => {
    const res = await disp(inactiva.id, `fecha=${masDias(hoy(), 1)}`);
    assert.equal(res.status, 404);
    assert.equal(res.body.error, "Cancha no encontrada");
  });
});
