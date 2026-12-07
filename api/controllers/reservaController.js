import { matchedData } from "express-validator";
import { Cancha, Reserva, Sede, Usuario } from "../models/index.js";
import { aHora, aMinutos, ahoraColombia, sePisan } from "../helpers/fechas.js";
import { Op } from "sequelize";
import db from "../config/db.js";
import { crearError } from "../helpers/errores.js";
import { emailReserva } from "../helpers/emails.js";

/**
 * GET /api/canchas/:id/disponibilidad?fecha=AAAA-MM-DD (público)
 *
 * Devuelve los bloques de 1 hora de una cancha para un día, marcando cuáles se pueden reservar.
 * Antes de llegar aquí ya pasaron: validarDisponibilidad + validarCampos (400 si la fecha falta,
 * no es AAAA-MM-DD o ya pasó).
 *
 * Reglas:
 * - Los bloques van desde la apertura de la sede, de 60 en 60, y solo si caben completos antes del cierre
 *   (sede de 08:00 a 22:30 → el último bloque es 21:00–22:00).
 * - Un bloque está ocupado si alguna reserva **confirmada** lo pisa. Tocarse en el borde no cuenta:
 *   una reserva de 19:00 a 21:00 ocupa 19–20 y 20–21, pero no 18–19 ni 21–22.
 * - Las reservas canceladas no ocupan nada: al cancelar, el horario vuelve a quedar libre solo.
 * - Si la fecha es hoy (hora Colombia), los bloques que ya empezaron salen ocupados, aunque haya sido
 *   hace un minuto: ya no se pueden reservar.
 * - Las reservas se traen en una sola consulta para toda la cancha y el día (no una por bloque, evita el N+1).
 *
 * Todo se calcula en minutos desde las 00:00 (aMinutos/aHora) para comparar con números y no con strings.
 *
 * @param {import("express").Request} req  params.id = id de la cancha; query.fecha ya validada.
 * @param {import("express").Response} res
 * @returns {Promise<import("express").Response>}
 *   - 200 `{ fecha, horas: [{ inicio: "HH:MM", fin: "HH:MM", libre: boolean }] }`
 *   - 404 `{ error: "Cancha no encontrada" }` si el id no es numérico, no existe o la cancha está inactiva.
 *
 * @example
 * // GET /api/canchas/104/disponibilidad?fecha=2026-12-05  (sede 06:00–23:00, reserva 20:00–23:00)
 * // 200 → { fecha: "2026-12-05", horas: [
 * //   { inicio: "06:00", fin: "07:00", libre: true },
 * //   ...
 * //   { inicio: "20:00", fin: "21:00", libre: false },
 * //   { inicio: "21:00", fin: "22:00", libre: false },
 * //   { inicio: "22:00", fin: "23:00", libre: false } ] }
 */
export const disponibilidad = async (req, res) => {
  // Un id no numérico ("abc") no puede ser una cancha: 404 sin consultar la BD.
  if (!/^\d+$/.test(req.params.id)) return res.status(404).json({ error: "Cancha no encontrada" });

  // Se trae la sede junto con la cancha porque de ella salen los horarios de apertura y cierre.
  const cancha = await Cancha.findByPk(req.params.id, { include: Sede });

  // Una cancha inactiva se trata como si no existiera: no se muestra ni se puede reservar.
  if (!cancha || !cancha.activa) return res.status(404).json({ error: "Cancha no encontrada" });

  // matchedData devuelve la fecha ya validada (en Express 5 req.query no guarda lo que sanitiza el validador).
  const { fecha } = matchedData(req);

  // "06:00:00" → 360, "23:00:00" → 1380
  const apertura = aMinutos(cancha.sede.horaApertura);
  const cierre = aMinutos(cancha.sede.horaCierre);

  // Bloques de 1 hora: solo se agrega uno si termina antes o justo en el cierre.
  const bloques = [];
  for (let inicio = apertura; inicio + 60 <= cierre; inicio += 60) {
    bloques.push({ inicio, fin: inicio + 60 });
  }

  // Una sola consulta con todas las reservas confirmadas de esta cancha en ese día
  // (usa el índice [canchaId, fecha] del modelo Reserva). Las canceladas quedan fuera.
  const reservas = await Reserva.findAll({
    where: { canchaId: cancha.id, fecha, estado: "confirmada" },
    attributes: ["horaInicio", "horaFin"],
  });

  // Se pasan las reservas a minutos para poder compararlas con los bloques usando sePisan.
  const ocupados = reservas.map((r) => ({
    inicio: aMinutos(r.horaInicio),
    fin: aMinutos(r.horaFin),
  }));

  // La hora actual de Colombia, no la del servidor (que puede estar en UTC).
  const ahora = ahoraColombia();
  const esHoy = fecha === ahora.fecha;

  const horas = bloques.map((bloque) => {
    // Ocupado si alguna reserva se cruza con el bloque (tocarse en el borde no cuenta).
    const reservado = ocupados.some((o) => sePisan(bloque, o));

    // Solo aplica hoy: con <=, el bloque de las 17:00 deja de estar libre a las 17:00 en punto.
    const yaEmpezo = esHoy && bloque.inicio <= ahora.minutos;

    // Libre solo si nadie lo reservó y todavía no empieza. Se responde en formato "HH:MM".
    return { inicio: aHora(bloque.inicio), fin: aHora(bloque.fin), libre: !reservado && !yaEmpezo };
  });

  return res.status(200).json({ fecha, horas });
};

export const crearReserva = async (req, res) => {
  const { canchaId, fecha, horaInicio, horas } = matchedData(req);

  const inicio = aMinutos(horaInicio);
  const fin = inicio + horas * 60;

  // La hora actual de Colombia, no la del servidor (que puede estar en UTC).
  const ahora = ahoraColombia();

  // No depende de la cancha: si falla, se responde sin abrir la transacción ni bloquear nada.
  if (fecha === ahora.fecha && inicio <= ahora.minutos) {
    return res.status(400).json({ error: "Esa hora ya pasó" });
  }

  const { reserva, cancha } = await db.transaction(async (t) => {
    const cancha = await Cancha.findByPk(canchaId, {
      include: Sede,
      transaction: t,
      lock: t.LOCK.UPDATE,
    });

    // Una cancha inactiva se trata como si no existiera: no se muestra ni se puede reservar.
    if (!cancha || !cancha.activa) throw crearError(404, "Cancha no encontrada");

    // "06:00:00" → 360, "23:00:00" → 1380
    const apertura = aMinutos(cancha.sede.horaApertura);
    const cierre = aMinutos(cancha.sede.horaCierre);

    // Debe empezar donde empieza un bloque de disponibilidad (apertura + múltiplos de 60).
    if (inicio < apertura || (inicio - apertura) % 60 !== 0) {
      throw crearError(400, "La hora de inicio no es válida para esta sede");
    }

    if (fin > cierre) throw crearError(400, "El turno termina después del cierre");

    const choque = await Reserva.findOne({
      where: {
        canchaId,
        fecha,
        estado: "confirmada",
        horaInicio: { [Op.lt]: aHora(fin) },
        horaFin: { [Op.gt]: aHora(inicio) },
      },
      transaction: t,
    });

    if (choque) throw crearError(409, "Ese horario ya está reservado");

    const total = ((Math.round(Number(cancha.precioHora) * 100) * horas) / 100).toFixed(2);

    // Campos escritos a mano: total, estado y usuarioId nunca salen del body (mass assignment).
    const reserva = await Reserva.create(
      {
        canchaId,
        usuarioId: req.usuario.id,
        fecha,
        horaInicio: aHora(inicio),
        horaFin: aHora(fin),
        total,
      },
      { transaction: t },
    );

    return { reserva, cancha };
  });

  emailReserva({
    email: req.usuario.email,
    nombre: req.usuario.nombre,
    sede: cancha.sede.nombre,
    direccion: cancha.sede.direccion,
    cancha: cancha.nombre,
    fecha,
    horaInicio: aHora(inicio),
    horaFin: aHora(fin),
    total: reserva.total,
  }).catch((err) => console.error("❌ No se pudo enviar el email de reserva:", err));

  // La respuesta se arma a mano: sin usuarioId, createdAt ni updatedAt.
  return res.status(201).json({
    id: reserva.id,
    canchaId,
    fecha,
    horaInicio: aHora(inicio),
    horaFin: aHora(fin),
    estado: reserva.estado,
    total: reserva.total,
  });
};

export const misReservas = async (req, res) => {
  const { tipo = "proximas" } = matchedData(req);

  const ahora = ahoraColombia();
  const hoy = ahora.fecha;
  const ahoraHHMM = aHora(ahora.minutos);

  const condiciones = {
    proximas: {
      [Op.or]: [{ fecha: { [Op.gt]: hoy } }, { fecha: hoy, horaFin: { [Op.gt]: ahoraHHMM } }],
    },
    pasadas: {
      [Op.or]: [{ fecha: { [Op.lt]: hoy } }, { fecha: hoy, horaFin: { [Op.lte]: ahoraHHMM } }],
    },
  };

  const direccion = tipo === "pasadas" ? "DESC" : "ASC";

  const reservas = await Reserva.findAll({
    where: { usuarioId: req.usuario.id, ...condiciones[tipo] },
    attributes: ["id", "fecha", "horaInicio", "horaFin", "estado", "total"],
    include: {
      model: Cancha,
      attributes: ["id", "nombre", "deporte"],
      include: {
        model: Sede,
        attributes: ["id", "nombre", "direccion", "ciudad"],
      },
    },
    order: [
      ["fecha", direccion],
      ["horaInicio", direccion],
    ],
  });

  const respuesta = reservas.map((r) => {
    const reserva = r.toJSON();
    return {
      ...reserva,
      horaInicio: reserva.horaInicio.slice(0, 5),
      horaFin: reserva.horaFin.slice(0, 5),
    };
  });

  return res.status(200).json(respuesta);
};

export const cancelarReserva = async (req, res) => {
  const { reserva } = req;

  if (reserva.estado === "cancelada") {
    return res.status(409).json({ error: "La reserva ya está cancelada" });
  }

  const ahora = ahoraColombia();
  const dias = (Date.parse(reserva.fecha) - Date.parse(ahora.fecha)) / 86_400_000;
  const faltan = dias * 1440 + aMinutos(reserva.horaInicio) - ahora.minutos;

  if (faltan < 120) {
    return res.status(409).json({ error: "Solo puedes cancelar hasta 2 horas antes" });
  }

  reserva.estado = "cancelada";
  await reserva.save();

  return res.status(200).json({
    id: reserva.id,
    canchaId: reserva.canchaId,
    fecha: reserva.fecha,
    horaInicio: reserva.horaInicio.slice(0, 5),
    horaFin: reserva.horaFin.slice(0, 5),
    estado: reserva.estado,
    total: reserva.total,
  });
};

export const reservasDeMisSedes = async (req, res) => {
  const { fecha, sedeId } = matchedData(req);

  if (sedeId) {
    const sede = await Sede.findByPk(sedeId);

    if (!sede) return res.status(404).json({ error: "Sede no encontrada" });

    if (sede.usuarioId !== req.usuario.id) {
      return res.status(403).json({ error: "No tienes permiso para esta acción" });
    }
  }

  const reservas = await Reserva.findAll({
    where: { fecha },
    attributes: ["id", "fecha", "horaInicio", "horaFin", "estado", "total"],
    include: [
      {
        model: Cancha,
        attributes: ["id", "nombre"],
        required: true,
        include: {
          model: Sede,
          attributes: ["id", "nombre"],
          where: { usuarioId: req.usuario.id, ...(sedeId && { id: sedeId }) },
        },
      },
      {
        model: Usuario,
        attributes: ["nombre", "email", "telefono"],
      },
    ],
    order: [
      [Cancha, Sede, "nombre", "ASC"],
      [Cancha, "nombre", "ASC"],
      ["horaInicio", "ASC"],
    ],
  });

  const respuesta = reservas.map((r) => {
    const reserva = r.toJSON();
    return {
      ...reserva,
      horaInicio: reserva.horaInicio.slice(0, 5),
      horaFin: reserva.horaFin.slice(0, 5),
    };
  });

  return res.status(200).json(respuesta);
};
