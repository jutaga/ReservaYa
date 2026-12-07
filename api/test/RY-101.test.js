// RY-101: GET /api/admin/reservas — solo las de mis sedes, con cliente sin datos sensibles, en orden
import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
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
after(cerrarBD);

const masDias = (fecha, n) =>
  new Date(Date.parse(fecha) + n * 86_400_000).toISOString().slice(0, 10);
const MANANA = masDias(ahoraColombia().fecha, 1);

describe("GET /api/admin/reservas: listado", () => {
  let agente, norte, sur, ids;
  before(async () => {
    const admin = await crearAdmin();
    agente = await agenteDe(admin);
    const otroAdmin = await crearAdmin();
    const ana = await crearUsuario({
      nombre: "Ana",
      email: "ana@ejemplo.test",
      telefono: "3001112233",
    });
    const luis = await crearUsuario({ nombre: "Luis", email: "luis@ejemplo.test" });
    // Nombres elegidos para que el orden alfabético no coincida con el de creación
    sur = await crearSede(admin, { nombre: "Zeta Sur" });
    norte = await crearSede(admin, { nombre: "Alfa Norte" });
    const ajena = await crearSede(otroAdmin, { nombre: "Ajena" });
    const surB = await crearCancha(sur, { nombre: "B" });
    const surA = await crearCancha(sur, { nombre: "A" });
    const norteX = await crearCancha(norte, { nombre: "X" });
    const ajenaC = await crearCancha(ajena, { nombre: "C" });
    const nueva = (cancha, cliente, horaInicio, horaFin, extra = {}) =>
      Reserva.create({
        canchaId: cancha.id,
        usuarioId: cliente.id,
        fecha: MANANA,
        horaInicio,
        horaFin,
        total: "90000.00",
        ...extra,
      });
    ids = {
      surB18: (await nueva(surB, ana, "18:00", "19:00")).id,
      surA20: (await nueva(surA, luis, "20:00", "21:00")).id,
      surA09: (await nueva(surA, ana, "09:00", "10:00", { estado: "cancelada" })).id,
      norteX15: (await nueva(norteX, luis, "15:00", "17:00")).id,
    };
    await nueva(ajenaC, ana, "10:00", "11:00");
    await nueva(norteX, ana, "10:00", "11:00", { fecha: masDias(MANANA, 1) });
  });
  const pedir = (qs) => agente.get(`/api/admin/reservas?${qs}`);

  test("sin sedeId: solo las de mis sedes ese día, ordenadas por sede, cancha y hora", async () => {
    const res = await pedir(`fecha=${MANANA}`);
    assert.equal(res.status, 200);
    assert.deepEqual(
      res.body.map((r) => r.id),
      [ids.norteX15, ids.surA09, ids.surA20, ids.surB18],
    );
  });

  test("con sedeId: solo las de esa sede", async () => {
    const res = await pedir(`fecha=${MANANA}&sedeId=${sur.id}`);
    assert.deepEqual(
      res.body.map((r) => r.id),
      [ids.surA09, ids.surA20, ids.surB18],
    );
    assert.ok(res.body.every((r) => r.cancha.sede.id === sur.id));
  });

  test("las canceladas salen con su estado", async () => {
    const r = (await pedir(`fecha=${MANANA}`)).body.find((x) => x.id === ids.surA09);
    assert.equal(r.estado, "cancelada");
  });

  test("cada reserva: cancha { id, nombre, sede { id, nombre } }, horas HH:MM y del cliente solo nombre, email y telefono", async () => {
    const r = (await pedir(`fecha=${MANANA}`)).body.find((x) => x.id === ids.surB18);
    assert.equal(r.horaInicio, "18:00");
    assert.equal(r.horaFin, "19:00");
    assert.equal(r.total, "90000.00");
    assert.deepEqual(Object.keys(r.cancha).sort(), ["id", "nombre", "sede"]);
    assert.deepEqual(Object.keys(r.cancha.sede).sort(), ["id", "nombre"]);
    assert.deepEqual(r.usuario, {
      nombre: "Ana",
      email: "ana@ejemplo.test",
      telefono: "3001112233",
    });
    for (const campo of ["usuarioId", "canchaId", "createdAt", "updatedAt"]) {
      assert.equal(r[campo], undefined, `no debería salir ${campo}`);
    }
    const todo = JSON.stringify((await pedir(`fecha=${MANANA}`)).body);
    for (const sensible of ["password", "token", "versionToken", "confirmado"]) {
      assert.ok(!todo.includes(`"${sensible}"`), `sale ${sensible}`);
    }
  });

  test("un día sin reservas → []", async () => {
    assert.deepEqual((await pedir(`fecha=${masDias(MANANA, 10)}`)).body, []);
  });

  test("otro admin no ve las reservas de mis sedes", async () => {
    const otro = await agenteDe(await crearAdmin());
    assert.deepEqual((await otro.get(`/api/admin/reservas?fecha=${MANANA}`)).body, []);
  });
});
