// Fechas y horas de las reservas (RY-50..54). La API trabaja con fechas "YYYY-MM-DD" y horas "HH:MM"
// en hora de Colombia; aquí se calcula "hoy" en esa zona, aunque el navegador esté en otra.

const PARTES = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

// { fecha: "2026-12-01", minutos: 1145 }
export function ahoraColombia() {
  const p = Object.fromEntries(PARTES.formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { fecha: `${p.year}-${p.month}-${p.day}`, minutos: Number(p.hour) * 60 + Number(p.minute) };
}

export const aMinutos = (hora) => {
  const [h, m] = String(hora).split(":").map(Number);
  return h * 60 + m;
};
export const aHora = (min) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

// "2026-12-28" + 3 días. Se calcula en UTC para no depender de la zona del navegador.
export const sumarDias = (fecha, dias) => new Date(Date.parse(fecha) + dias * 86_400_000).toISOString().slice(0, 10);

// Una fecha "YYYY-MM-DD" es medianoche UTC: se formatea en UTC para que no salga el día anterior.
const fmt = (opciones) => new Intl.DateTimeFormat("es-CO", { timeZone: "UTC", ...opciones });
const LARGA = fmt({ weekday: "long", day: "numeric", month: "long" });
const LARGA_ANIO = fmt({ weekday: "long", day: "numeric", month: "long", year: "numeric" });
const SEMANA = fmt({ weekday: "short" });
const MES = fmt({ month: "short" });

const enFecha = (fecha) => new Date(`${fecha}T00:00:00Z`);
const sinPunto = (s) => s.replace(".", "");

// "Domingo, 28 de diciembre" (con el año si no es el actual).
// Con { enFrase: true } va en minúscula, para usarla en mitad de una frase.
export function fechaLarga(fecha, { enFrase = false } = {}) {
  const anioActual = ahoraColombia().fecha.slice(0, 4);
  const texto = (fecha.slice(0, 4) === anioActual ? LARGA : LARGA_ANIO).format(enFecha(fecha));
  return enFrase ? texto : texto.charAt(0).toUpperCase() + texto.slice(1);
}

// Para el calendario de días y las tarjetas: { semana: "dom", dia: "28", mes: "dic" }
export function partesFecha(fecha) {
  const d = enFecha(fecha);
  return { semana: sinPunto(SEMANA.format(d)), dia: String(d.getUTCDate()), mes: sinPunto(MES.format(d)) };
}

// "Hoy", "Mañana" o null
export function diaRelativo(fecha) {
  const hoy = ahoraColombia().fecha;
  if (fecha === hoy) return "Hoy";
  if (fecha === sumarDias(hoy, 1)) return "Mañana";
  if (fecha === sumarDias(hoy, -1)) return "Ayer";
  return null;
}

// Minutos que faltan para que empiece una reserva (negativo si ya empezó)
export function minutosHasta(reserva, ahora = ahoraColombia()) {
  const dias = (Date.parse(reserva.fecha) - Date.parse(ahora.fecha)) / 86_400_000;
  return dias * 1440 + aMinutos(reserva.horaInicio) - ahora.minutos;
}

// Regla de RY-53: se puede cancelar hasta 2 horas antes
export const MINUTOS_CANCELAR = 120;

export const duracion = (reserva) => (aMinutos(reserva.horaFin) - aMinutos(reserva.horaInicio)) / 60;

export const ESTADOS = {
  confirmada: { texto: "Confirmada", color: "success" },
  cancelada: { texto: "Cancelada", color: "default" },
};

export const horasTexto = (n) => `${n} ${n === 1 ? "hora" : "horas"}`;
