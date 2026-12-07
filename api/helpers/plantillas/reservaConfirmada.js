// Plantilla del correo de reserva confirmada. El maquetado está en ./base.js.
import { crearEmailConEnlace } from "./base.js";

// "2026-12-28" se interpreta como medianoche UTC. En hora de Colombia (UTC-5) eso es el día 27
// a las 19:00, así que se formatea en UTC para que salga el mismo día que se reservó.
const formatearFecha = (fecha) =>
  new Date(fecha).toLocaleDateString("es-CO", { dateStyle: "full", timeZone: "UTC" });

// "180000.00" → "$ 180.000". El total llega como string (DECIMAL de MySQL).
const formatoPesos = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
});

/**
 * sede, direccion y cancha los escribe un admin y podrían traer HTML: se pasan tal cual
 * porque crearEmailConEnlace escapa los detalles (escaparlos aquí también los escaparía dos veces).
 *
 * @example
 * plantillaReservaConfirmada({
 *   nombre: "Ana", sede: "Sede Norte", direccion: "Calle 1 # 2-3", cancha: "Cancha 1",
 *   fecha: "2026-12-28", horaInicio: "19:00", horaFin: "21:00", total: "180000.00",
 *   enlace: "http://localhost:5173/mis-reservas",
 * }); // → { html, text }
 */
export const plantillaReservaConfirmada = ({
  nombre,
  sede,
  direccion,
  cancha,
  fecha,
  horaInicio,
  horaFin,
  total,
  enlace,
}) =>
  crearEmailConEnlace({
    titulo: "Tu reserva está confirmada",
    previa: `${cancha} en ${sede}, ${formatearFecha(fecha)} de ${horaInicio} a ${horaFin}.`,
    nombre,
    parrafos: ["Tu reserva quedó confirmada. Estos son los datos:"],
    detalles: [
      { etiqueta: "Sede", valor: sede },
      { etiqueta: "Dirección", valor: direccion },
      { etiqueta: "Cancha", valor: cancha },
      { etiqueta: "Fecha", valor: formatearFecha(fecha) },
      { etiqueta: "Horario", valor: `${horaInicio} a ${horaFin}` },
      { etiqueta: "Total", valor: formatoPesos.format(Number(total)) },
    ],
    textoBoton: "Ver mis reservas",
    enlace,
    textoEnlace: "Consulta tus reservas en este enlace:",
    pie: "Si no puedes asistir, cancela la reserva desde Mis reservas para liberar el horario.",
  });
