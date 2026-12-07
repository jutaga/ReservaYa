// RY-100: GET /api/admin/reservas — validación de fecha y sedeId, 403/404 de la sede
import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { ahoraColombia } from "../helpers/fechas.js";
import {
  app,
  request,
  limpiarBD,
  cerrarBD,
  crearUsuario,
  crearAdmin,
  agenteDe,
  crearSede,
} from "./helpers.js";

before(limpiarBD);
after(cerrarBD);

const masDias = (fecha, n) =>
  new Date(Date.parse(fecha) + n * 86_400_000).toISOString().slice(0, 10);
const campos = (res) => (res.body.errores ?? []).map((e) => e.campo);

describe("GET /api/admin/reservas: filtros", () => {
  let agente, mia, ajena, hoy;
  before(async () => {
    hoy = ahoraColombia().fecha;
    const admin = await crearAdmin();
    agente = await agenteDe(admin);
    mia = await crearSede(admin);
    ajena = await crearSede(await crearAdmin());
  });
  const pedir = (qs) => agente.get(`/api/admin/reservas?${qs}`);

  test("sin fecha → 400 en fecha", async () => {
    const res = await agente.get("/api/admin/reservas");
    assert.equal(res.status, 400);
    assert.ok(campos(res).includes("fecha"));
  });

  test("fecha mal formada, imposible o repetida → 400", async () => {
    for (const qs of [
      "fecha=2030-02-30",
      "fecha=28-12-2026",
      "fecha=hoy",
      `fecha=${hoy}&fecha=${hoy}`,
    ]) {
      const res = await pedir(qs);
      assert.equal(res.status, 400, qs);
      assert.ok(campos(res).includes("fecha"), qs);
    }
  });

  test("fechas pasadas, de hoy y futuras → 200 (el admin consulta días anteriores)", async () => {
    for (const f of [masDias(hoy, -30), masDias(hoy, -1), hoy, masDias(hoy, 5)]) {
      const res = await pedir(`fecha=${f}`);
      assert.equal(res.status, 200, f);
      assert.ok(Array.isArray(res.body), f);
    }
  });

  test("sedeId que no es un entero ≥ 1 → 400 en sedeId", async () => {
    for (const s of ["abc", "0", "-1", "1.5", `${mia.id}&sedeId=${mia.id}`]) {
      const res = await pedir(`fecha=${hoy}&sedeId=${s}`);
      assert.equal(res.status, 400, s);
      assert.ok(campos(res).includes("sedeId"), s);
    }
  });

  test("sedeId propio → 200; de otro admin → 403; inexistente → 404", async () => {
    assert.equal((await pedir(`fecha=${hoy}&sedeId=${mia.id}`)).status, 200);
    const otra = await pedir(`fecha=${hoy}&sedeId=${ajena.id}`);
    assert.equal(otra.status, 403);
    assert.equal(otra.body.error, "No tienes permiso para esta acción");
    const nada = await pedir(`fecha=${hoy}&sedeId=999999`);
    assert.equal(nada.status, 404);
    assert.equal(nada.body.error, "Sede no encontrada");
  });

  test("sin sesión → 401; con sesión de cliente → 403", async () => {
    assert.equal((await request(app).get(`/api/admin/reservas?fecha=${hoy}`)).status, 401);
    const cliente = await agenteDe(await crearUsuario());
    assert.equal((await cliente.get(`/api/admin/reservas?fecha=${hoy}`)).status, 403);
  });
});
