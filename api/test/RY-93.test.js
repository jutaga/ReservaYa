// RY-93: ruta POST /api/reservas, auth y validación del body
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
} from "./helpers.js";

before(limpiarBD);
after(cerrarBD);

const masDias = (fecha, n) =>
  new Date(Date.parse(fecha) + n * 86_400_000).toISOString().slice(0, 10);
const MANANA = masDias(ahoraColombia().fecha, 1);
const valido = { canchaId: 1, fecha: MANANA, horaInicio: "19:00", horas: 2 };
const campos = (res) => (res.body.errores ?? []).map((e) => e.campo);

describe("POST /api/reservas: sesión y rol", () => {
  test("sin cookie → 401", async () => {
    assert.equal((await request(app).post("/api/reservas").send(valido)).status, 401);
  });

  test("con sesión de admin → 403", async () => {
    const admin = await agenteDe(await crearAdmin());
    assert.equal((await admin.post("/api/reservas").send(valido)).status, 403);
  });
});

describe("POST /api/reservas: validación del body", () => {
  let cliente;
  before(async () => {
    cliente = await agenteDe(await crearUsuario());
  });
  const enviar = (body) => cliente.post("/api/reservas").send(body);

  test("body vacío → 400 con canchaId, fecha, horaInicio y horas", async () => {
    const res = await enviar({});
    assert.equal(res.status, 400);
    for (const c of ["canchaId", "fecha", "horaInicio", "horas"])
      assert.ok(campos(res).includes(c), `falta ${c}`);
  });

  test("horas fuera de 1–3, decimal, texto o array → 400 en horas", async () => {
    for (const horas of [0, 4, 1.5, "dos", [2], null, true]) {
      const res = await enviar({ ...valido, horas });
      assert.equal(res.status, 400, JSON.stringify(horas));
      assert.ok(campos(res).includes("horas"), `${JSON.stringify(horas)}: falta el error en horas`);
      assert.equal(
        res.body.errores.find((e) => e.campo === "horas").mensaje,
        "Puedes reservar de 1 a 3 horas",
      );
    }
  });

  test("canchaId que no es un entero ≥ 1 → 400", async () => {
    for (const canchaId of [0, -1, 1.5, "abc", [1], {}]) {
      const res = await enviar({ ...valido, canchaId });
      assert.equal(res.status, 400, JSON.stringify(canchaId));
      assert.ok(campos(res).includes("canchaId"), JSON.stringify(canchaId));
    }
  });

  test("horaInicio mal formada → 400", async () => {
    for (const horaInicio of ["7:00", "25:00", "19:60", "19h", 1900, ["19:00"]]) {
      const res = await enviar({ ...valido, horaInicio });
      assert.equal(res.status, 400, JSON.stringify(horaInicio));
      assert.ok(campos(res).includes("horaInicio"), JSON.stringify(horaInicio));
    }
  });

  test("fecha de ayer o imposible → 400 en fecha", async () => {
    const ayer = await enviar({ ...valido, fecha: masDias(ahoraColombia().fecha, -1) });
    assert.equal(ayer.status, 400);
    assert.equal(ayer.body.errores.find((e) => e.campo === "fecha")?.mensaje, "La fecha ya pasó");
    const imposible = await enviar({ ...valido, fecha: "2030-02-30" });
    assert.equal(imposible.status, 400);
    assert.ok(campos(imposible).includes("fecha"));
  });

  // Un body válido pasa la validación: no hay `errores`. Lo que responda después (201, 404 porque la
  // cancha 1 no existe en la BD de test, 409…) ya es cosa de RY-94.
  test("un body válido pasa la validación (sin errores de campo)", async () => {
    const res = await enviar(valido);
    assert.equal(res.body.errores, undefined, `status ${res.status}: ${JSON.stringify(res.body)}`);
  });

  test('números como string también valen ("2", "1")', async () => {
    const res = await enviar({ ...valido, canchaId: "1", horas: "2" });
    assert.equal(res.body.errores, undefined, `status ${res.status}: ${JSON.stringify(res.body)}`);
  });
});
