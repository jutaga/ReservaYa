// RY-90: helpers de fechas y horas (funciones puras: sin BD)
import { describe, test, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import { aMinutos, aHora, ahoraColombia, sePisan } from "../helpers/fechas.js";

describe("aMinutos / aHora", () => {
  test("convierten en los dos sentidos, con y sin segundos", () => {
    assert.equal(aMinutos("00:00"), 0);
    assert.equal(aMinutos("19:30"), 1170);
    assert.equal(aMinutos("23:59:00"), 1439);
    assert.equal(aMinutos("08:00:00"), 480, "MySQL devuelve los TIME con segundos");
    assert.equal(aHora(0), "00:00");
    assert.equal(aHora(540), "09:00");
    assert.equal(aHora(1439), "23:59");
    assert.equal(aHora(aMinutos("07:30")), "07:30");
  });
});

describe("ahoraColombia", () => {
  afterEach(() => mock.timers.reset());
  const fijar = (iso) => mock.timers.enable({ apis: ["Date"], now: new Date(iso) });

  test("formato: fecha YYYY-MM-DD y minutos entre 0 y 1439", () => {
    const { fecha, minutos } = ahoraColombia();
    assert.match(fecha, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(Number.isInteger(minutos) && minutos >= 0 && minutos <= 1439);
  });

  test("usa la hora de Colombia (UTC-5), no la de la máquina", () => {
    fijar("2026-12-02T17:15:00Z");
    assert.deepEqual(ahoraColombia(), { fecha: "2026-12-02", minutos: 12 * 60 + 15 });
  });

  test("a las 04:30 UTC en Colombia todavía es el día anterior", () => {
    fijar("2026-12-02T04:30:00Z");
    assert.deepEqual(ahoraColombia(), { fecha: "2026-12-01", minutos: 23 * 60 + 30 });
  });

  test("medianoche en Colombia → minutos 0 (no 24:00)", () => {
    fijar("2026-12-02T05:00:00Z");
    assert.deepEqual(ahoraColombia(), { fecha: "2026-12-02", minutos: 0 });
  });

  test("cambio de año", () => {
    fijar("2027-01-01T04:59:00Z");
    assert.deepEqual(ahoraColombia(), { fecha: "2026-12-31", minutos: 23 * 60 + 59 });
  });
});

describe("sePisan", () => {
  const r = (a, b) => ({ inicio: aMinutos(a), fin: aMinutos(b) });
  test("solape parcial, total o contenido → true", () => {
    assert.equal(sePisan(r("19:00", "21:00"), r("20:00", "21:00")), true);
    assert.equal(sePisan(r("19:00", "21:00"), r("18:00", "22:00")), true);
    assert.equal(sePisan(r("19:00", "21:00"), r("19:00", "21:00")), true);
    assert.equal(sePisan(r("18:00", "22:00"), r("19:00", "20:00")), true);
  });
  test("solo tocarse en el borde o estar separados → false", () => {
    assert.equal(sePisan(r("19:00", "21:00"), r("21:00", "22:00")), false);
    assert.equal(sePisan(r("19:00", "21:00"), r("17:00", "19:00")), false);
    assert.equal(sePisan(r("08:00", "09:00"), r("10:00", "11:00")), false);
  });
  test("es simétrica", () => {
    const a = r("19:00", "21:00");
    const b = r("20:00", "22:00");
    assert.equal(sePisan(a, b), sePisan(b, a));
  });
});
