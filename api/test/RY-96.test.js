// RY-96: plantilla del email de reserva confirmada (función pura: sin BD ni envío)
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { plantillaReservaConfirmada } from "../helpers/plantillas/reservaConfirmada.js";

const datos = {
  nombre: "Ana",
  sede: "Club Los Pinos",
  direccion: "Calle 10 # 20-30",
  cancha: "Cancha 1",
  fecha: "2026-12-28",
  horaInicio: "19:00",
  horaFin: "21:00",
  total: "180000.00",
  enlace: "http://localhost:5173/mis-reservas",
};

describe("plantillaReservaConfirmada", () => {
  test("el texto plano trae todos los datos y el enlace", () => {
    const { text } = plantillaReservaConfirmada(datos);
    for (const parte of [
      "Ana",
      "Club Los Pinos",
      "Calle 10 # 20-30",
      "Cancha 1",
      "28 de diciembre de 2026",
      "19:00",
      "21:00",
      "180.000",
      "http://localhost:5173/mis-reservas",
    ]) {
      assert.ok(text.includes(parte), `falta "${parte}" en el texto`);
    }
  });

  test("la fecha sale el mismo día que se reservó (no el anterior por la zona horaria)", () => {
    const { text, html } = plantillaReservaConfirmada({ ...datos, fecha: "2027-01-01" });
    assert.ok(text.includes("1 de enero de 2027"));
    assert.ok(!text.includes("31 de diciembre"));
    assert.ok(html.includes("1 de enero de 2027"));
  });

  test("el HTML trae los datos y el botón al enlace", () => {
    const { html } = plantillaReservaConfirmada(datos);
    assert.ok(html.includes("Club Los Pinos"));
    // Intl pone un espacio de no separación (U+00A0) entre "$" y el número
    assert.match(html, /\$\s180\.000/);
    assert.ok(html.includes('href="http://localhost:5173/mis-reservas"'));
  });

  test("lo que escribe un admin se escapa en el HTML, una sola vez", () => {
    const { html, text } = plantillaReservaConfirmada({
      ...datos,
      sede: "<b>Club</b>",
      cancha: "<script>x()</script>",
      direccion: 'Calle "1" & 2',
    });
    assert.ok(!html.includes("<b>Club</b>"), "la sede sin escapar");
    assert.ok(!html.includes("<script>"), "la cancha sin escapar");
    assert.ok(html.includes("&lt;b&gt;Club&lt;/b&gt;"));
    assert.ok(!html.includes("&amp;lt;"), "escapado dos veces");
    assert.ok(html.includes("Calle &quot;1&quot; &amp; 2"));
    assert.ok(text.includes("<b>Club</b>"), "en el texto plano va tal cual");
  });
});
