// RY-95: POST /api/reservas dentro de una transacción con bloqueo (reservas simultáneas)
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

describe("Reservas simultáneas", () => {
  let clientes, cancha;
  before(async () => {
    clientes = [];
    for (let i = 0; i < 5; i++) clientes.push(await agenteDe(await crearUsuario()));
    cancha = await crearCancha(
      await crearSede(await crearAdmin(), { horaApertura: "08:00", horaCierre: "22:00" }),
    );
  });

  const aLaVez = (agentes, datos) =>
    Promise.all(
      agentes.map((a, i) =>
        a
          .post("/api/reservas")
          .send({ canchaId: cancha.id, ...(Array.isArray(datos) ? datos[i] : datos) }),
      ),
    );
  const cuantas = (where) => Reserva.count({ where: { canchaId: cancha.id, ...where } });

  test("2 clientes, el mismo turno, a la vez → un 201 y un 409; queda 1 reserva", async () => {
    const datos = { fecha: MANANA, horaInicio: "19:00", horas: 2 };
    const res = await aLaVez(clientes.slice(0, 2), datos);
    const estados = res.map((r) => r.status).sort();
    assert.deepEqual(estados, [201, 409]);
    assert.equal(res.find((r) => r.status === 409).body.error, "Ese horario ya está reservado");
    assert.equal(await cuantas({ fecha: MANANA }), 1);
  });

  test("5 clientes, el mismo turno, a la vez → un 201 y cuatro 409", async () => {
    const fecha = masDias(MANANA, 1);
    const res = await aLaVez(clientes, { fecha, horaInicio: "10:00", horas: 1 });
    const estados = res.map((r) => r.status).sort();
    assert.deepEqual(estados, [201, 409, 409, 409, 409]);
    assert.equal(await cuantas({ fecha }), 1);
  });

  test("5 clientes con turnos que se pisan en parte, a la vez → ninguna pareja solapada", async () => {
    const fecha = masDias(MANANA, 2);
    const turnos = [
      { horaInicio: "14:00", horas: 2 },
      { horaInicio: "15:00", horas: 2 },
      { horaInicio: "13:00", horas: 2 },
      { horaInicio: "15:00", horas: 1 },
      { horaInicio: "14:00", horas: 1 },
    ].map((t) => ({ fecha, ...t }));
    const res = await aLaVez(clientes, turnos);
    assert.ok(
      res.every((r) => [201, 409].includes(r.status)),
      res.map((r) => r.status).join(","),
    );
    const creadas = await Reserva.findAll({ where: { canchaId: cancha.id, fecha }, raw: true });
    assert.equal(creadas.length, res.filter((r) => r.status === 201).length);
    for (const a of creadas)
      for (const b of creadas)
        if (a.id < b.id)
          assert.ok(
            !(a.horaInicio < b.horaFin && b.horaInicio < a.horaFin),
            `se solapan ${a.horaInicio}-${a.horaFin} y ${b.horaInicio}-${b.horaFin}`,
          );
  });

  test("2 clientes, turnos distintos de la misma cancha, a la vez → dos 201", async () => {
    const fecha = masDias(MANANA, 3);
    const res = await aLaVez(clientes.slice(0, 2), [
      { fecha, horaInicio: "08:00", horas: 1 },
      { fecha, horaInicio: "09:00", horas: 1 },
    ]);
    assert.deepEqual(
      res.map((r) => r.status),
      [201, 201],
    );
  });

  test("si algo falla dentro de la transacción no queda ninguna reserva a medias", async () => {
    const fecha = masDias(MANANA, 4);
    const antes = await Reserva.count();
    const res = await clientes[0]
      .post("/api/reservas")
      .send({ canchaId: cancha.id, fecha, horaInicio: "21:00", horas: 3 });
    assert.equal(res.status, 400);
    assert.equal(await Reserva.count(), antes);
  });
});
