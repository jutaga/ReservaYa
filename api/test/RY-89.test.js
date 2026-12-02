// RY-89: modelo Reserva y sus asociaciones
import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import db from "../config/db.js";
import { Cancha, Reserva, Usuario } from "../models/index.js";
import {
  limpiarBD,
  cerrarBD,
  crearUsuario,
  crearAdmin,
  crearSede,
  crearCancha,
} from "./helpers.js";

before(limpiarBD);
after(cerrarBD);

const columnas = async () => {
  const filas = await db.query("SHOW COLUMNS FROM reservas", { type: db.QueryTypes.SELECT });
  return Object.fromEntries(filas.map((c) => [c.Field, c]));
};
const fks = () =>
  db.query(
    `SELECT k.COLUMN_NAME col, k.REFERENCED_TABLE_NAME tabla, r.DELETE_RULE alBorrar
     FROM information_schema.KEY_COLUMN_USAGE k
     JOIN information_schema.REFERENTIAL_CONSTRAINTS r
       ON r.CONSTRAINT_NAME = k.CONSTRAINT_NAME AND r.CONSTRAINT_SCHEMA = k.CONSTRAINT_SCHEMA
     WHERE k.TABLE_SCHEMA = DATABASE() AND k.TABLE_NAME = 'reservas'`,
    { type: db.QueryTypes.SELECT },
  );

const datos = (cancha, usuario, extra = {}) => ({
  canchaId: cancha.id,
  usuarioId: usuario.id,
  fecha: "2030-01-15",
  horaInicio: "19:00",
  horaFin: "21:00",
  total: "180000.00",
  ...extra,
});

describe("Tabla reservas", () => {
  test("tiene los campos con sus tipos", async () => {
    const c = await columnas();
    assert.equal(c.fecha.Type, "date");
    assert.equal(c.horaInicio.Type, "time");
    assert.equal(c.horaFin.Type, "time");
    assert.equal(c.total.Type, "decimal(10,2)");
    assert.equal(c.estado.Type, "enum('confirmada','cancelada')");
    assert.equal(c.estado.Default, "confirmada");
    for (const campo of [
      "fecha",
      "horaInicio",
      "horaFin",
      "total",
      "estado",
      "canchaId",
      "usuarioId",
    ]) {
      assert.equal(c[campo].Null, "NO", `${campo} debería ser NOT NULL`);
    }
  });

  test("FK a canchas y a usuarios con ON DELETE CASCADE", async () => {
    const lista = await fks();
    const de = (col) => lista.find((f) => f.col === col);
    assert.equal(de("canchaId")?.tabla, "canchas");
    assert.equal(de("canchaId")?.alBorrar, "CASCADE");
    assert.equal(de("usuarioId")?.tabla, "usuarios");
    assert.equal(de("usuarioId")?.alBorrar, "CASCADE");
  });

  test("índice por canchaId y fecha", async () => {
    const indices = await db.query("SHOW INDEX FROM reservas", { type: db.QueryTypes.SELECT });
    const porNombre = {};
    for (const i of indices) (porNombre[i.Key_name] ??= []).push(i.Column_name);
    assert.ok(
      Object.values(porNombre).some((cols) => cols.join(",") === "canchaId,fecha"),
      "falta un índice (canchaId, fecha)",
    );
  });
});

describe("Modelo Reserva", () => {
  let cancha, cliente;
  before(async () => {
    cancha = await crearCancha(await crearSede(await crearAdmin()));
    cliente = await crearUsuario();
  });

  test("se crea con estado confirmada por defecto y el total como DECIMAL", async () => {
    const r = await Reserva.create(datos(cancha, cliente));
    await r.reload();
    assert.equal(r.estado, "confirmada");
    assert.equal(r.total, "180000.00");
    assert.equal(r.horaInicio, "19:00:00");
  });

  test("sin cancha, sin usuario o con un estado fuera de la lista → error", async () => {
    await assert.rejects(Reserva.create(datos(cancha, cliente, { canchaId: null })));
    await assert.rejects(Reserva.create(datos(cancha, cliente, { usuarioId: null })));
    await assert.rejects(Reserva.create(datos(cancha, cliente, { estado: "pendiente" })));
    await assert.rejects(Reserva.create(datos(cancha, cliente, { total: null })));
  });

  test("las asociaciones funcionan en los dos sentidos", async () => {
    const r = await Reserva.create(
      datos(cancha, cliente, { horaInicio: "08:00", horaFin: "09:00" }),
    );
    const conTodo = await Reserva.findByPk(r.id, { include: [Cancha, Usuario] });
    assert.equal(conTodo.cancha.id, cancha.id);
    assert.equal(conTodo.usuario.id, cliente.id);
    const deLaCancha = await Cancha.findByPk(cancha.id, { include: Reserva });
    assert.ok(deLaCancha.reservas.some((x) => x.id === r.id));
  });

  test("al borrar la cancha o el usuario se borran sus reservas", async () => {
    const otraCancha = await crearCancha(await crearSede(await crearAdmin()));
    const otroCliente = await crearUsuario();
    const r1 = await Reserva.create(datos(otraCancha, cliente));
    const r2 = await Reserva.create(datos(cancha, otroCliente));
    await otraCancha.destroy();
    await otroCliente.destroy();
    assert.equal(await Reserva.findByPk(r1.id), null);
    assert.equal(await Reserva.findByPk(r2.id), null);
  });
});
