import { useEffect, useMemo, useState } from "react";
import { Modal, Skeleton, ToggleButton, ToggleButtonGroup } from "@heroui/react";
import { api } from "../api.js";
import { useAuth } from "../auth.jsx";
import { hora, nombreDeporte, precio } from "../sedes.js";
import { aHora, aMinutos, ahoraColombia, diaRelativo, fechaLarga, horasTexto, partesFecha, sumarDias } from "../reservas.js";
import { Aviso, Boton, BotonLink, Icon } from "./ui.jsx";

const DIAS_VISIBLES = 14;
const MAX_HORAS = 3; // RY-51: de 1 a 3 horas

// Modal para reservar una cancha (RY-50 y RY-51):
// 1. elige el día → GET /api/canchas/:id/disponibilidad?fecha=…
// 2. elige la hora de inicio y cuántas horas → POST /api/reservas
// El total que se muestra es orientativo: lo calcula la API.
export default function ReservarCancha({ sede, cancha, onCerrar }) {
  const abierto = !!cancha;
  return (
    <Modal.Backdrop isOpen={abierto} onOpenChange={(o) => !o && onCerrar()}>
      <Modal.Container scroll="outside">
        <Modal.Dialog className="sm:max-w-[600px]">
          <Modal.CloseTrigger />
          {/* key: al abrir otra cancha, el formulario empieza de cero */}
          {cancha && <Contenido key={cancha.id} sede={sede} cancha={cancha} onCerrar={onCerrar} />}
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}

function Contenido({ sede, cancha, onCerrar }) {
  const { usuario } = useAuth();
  const hoy = ahoraColombia().fecha;
  const [fecha, setFecha] = useState(hoy);
  const [disp, setDisp] = useState({ cargando: true });
  const [recarga, setRecarga] = useState(0);
  const [inicio, setInicio] = useState(null);
  const [horas, setHoras] = useState(1);
  const [envio, setEnvio] = useState({});

  useEffect(() => {
    const ctrl = new AbortController();
    setDisp((d) => ({ ...d, cargando: true, error: null }));
    api(`/canchas/${cancha.id}/disponibilidad?fecha=${fecha}`, { signal: ctrl.signal })
      .then((data) => {
        if (!Array.isArray(data.horas)) {
          console.warn("[contrato] GET /api/canchas/:id/disponibilidad debería devolver { fecha, horas: [{ inicio, fin, libre }] }");
          throw Object.assign(new Error("La respuesta de disponibilidad no tiene el formato esperado."),
            { contrato: 'GET /api/canchas/:id/disponibilidad debería responder { "fecha", "horas": [{ "inicio": "08:00", "fin": "09:00", "libre": true }] }.' });
        }
        setDisp({ horas: data.horas });
      })
      .catch((error) => { if (error.name !== "AbortError") setDisp({ error }); });
    return () => ctrl.abort();
  }, [cancha.id, fecha, recarga]);

  const bloques = disp.horas ?? [];

  // Cuántas horas seguidas están libres desde cada bloque (para limitar 1–3)
  const maxDesde = useMemo(() => {
    const m = {};
    for (let i = 0; i < bloques.length; i++) {
      let n = 0;
      while (n < MAX_HORAS && bloques[i + n]?.libre && (n === 0 || bloques[i + n].inicio === bloques[i + n - 1].fin)) n++;
      m[bloques[i].inicio] = n;
    }
    return m;
  }, [bloques]);

  const elegirDia = (f) => { setFecha(f); setInicio(null); setEnvio({}); };
  const elegirInicio = (h) => {
    setInicio(h);
    setHoras((n) => Math.min(n, maxDesde[h] || 1));
    setEnvio({});
  };

  const fin = inicio ? aHora(aMinutos(inicio) + horas * 60) : null;
  const enRango = (b) => inicio && aMinutos(b.inicio) >= aMinutos(inicio) && aMinutos(b.inicio) < aMinutos(fin);

  const reservar = async () => {
    setEnvio({ enviando: true });
    try {
      const reserva = await api("/reservas", { method: "POST", body: { canchaId: cancha.id, fecha, horaInicio: inicio, horas } });
      const faltan = ["id", "fecha", "horaInicio", "horaFin", "total", "estado"].filter((k) => reserva[k] == null);
      if (faltan.length) console.warn(`[contrato] POST /api/reservas debería devolver la reserva; faltan: ${faltan.join(", ")}`);
      if (/:\d\d:\d\d$/.test(reserva.horaInicio ?? "")) console.warn('[contrato] POST /api/reservas: las horas deberían venir como "HH:MM", sin segundos');
      setEnvio({ reserva });
    } catch (error) {
      setEnvio({ error });
      // 409: alguien reservó antes. Se vuelve a pedir la disponibilidad para que se vea ocupado.
      if (error.status === 409) { setInicio(null); setRecarga((n) => n + 1); }
    }
  };

  if (envio.reserva) return <Confirmada reserva={envio.reserva} sede={sede} cancha={cancha} onCerrar={onCerrar} />;

  const libres = bloques.filter((b) => b.libre).length;

  return (
    <>
      <Modal.Header>
        <Modal.Icon className="bg-accent-soft text-accent-soft-foreground"><Icon name="calendar" size={20} /></Modal.Icon>
        <Modal.Heading>Reservar {cancha.nombre}</Modal.Heading>
        <p className="text-sm text-muted">{sede.nombre} · {nombreDeporte(cancha.deporte)} · {precio(cancha.precioHora)} / hora</p>
      </Modal.Header>

      <Modal.Body className="grid gap-5">
        <fieldset className="grid min-w-0 gap-2">
          <legend className="mb-2 font-semibold">Día</legend>
          <Dias desde={hoy} fecha={fecha} onElegir={elegirDia} />
        </fieldset>

        <fieldset className="grid min-w-0 gap-2">
          <legend className="mb-2 flex w-full items-baseline justify-between gap-2 font-semibold">
            Hora de inicio
            {disp.horas && <span className="text-sm font-normal text-muted">{libres === 0 ? "Sin horas libres" : `${libres} libres`}</span>}
          </legend>
          {disp.error && <Aviso error={disp.error} />}
          {disp.cargando && !disp.horas && (
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">{Array.from({ length: 12 }, (_, i) => <Skeleton key={i} className="h-11 rounded-xl" />)}</div>
          )}
          {disp.horas && bloques.length === 0 && <p className="text-muted">Esta sede no tiene horario este día.</p>}
          {disp.horas && bloques.length > 0 && (
            <div className={`grid grid-cols-4 gap-2 sm:grid-cols-6 ${disp.cargando ? "opacity-60" : ""}`} aria-busy={disp.cargando}>
              {bloques.map((b) => {
                const elegido = enRango(b);
                return (
                  <button key={b.inicio} type="button" disabled={!b.libre} aria-pressed={b.inicio === inicio}
                    aria-label={`${b.inicio} a ${b.fin}, ${b.libre ? "libre" : "ocupado"}`}
                    onClick={() => elegirInicio(b.inicio)}
                    className={`h-11 rounded-xl border text-sm font-semibold tabular-nums transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
                      elegido ? "border-accent bg-accent text-accent-foreground"
                        : b.libre ? "border-border bg-surface hover:border-accent hover:text-accent"
                          : "cursor-not-allowed border-transparent bg-surface-secondary text-muted line-through opacity-70"}`}>
                    {b.inicio}
                  </button>
                );
              })}
            </div>
          )}
          {disp.horas && libres === 0 && bloques.length > 0 && (
            <p className="text-sm text-muted">{fecha === hoy ? "Ya no quedan horas libres hoy." : "Este día está completo."} Prueba con otro día.</p>
          )}
        </fieldset>

        {inicio && (
          <div className="grid gap-2">
            <p className="font-semibold" id="titulo-horas">Duración</p>
            <ToggleButtonGroup aria-labelledby="titulo-horas" selectionMode="single" disallowEmptySelection
              selectedKeys={new Set([String(horas)])} onSelectionChange={(k) => { setHoras(Number([...k][0])); setEnvio({}); }}>
              {[1, 2, 3].map((n) => (
                <ToggleButton key={n} id={String(n)} isDisabled={n > (maxDesde[inicio] || 1)} className="min-w-20">
                  {n > 1 && <ToggleButtonGroup.Separator />}
                  {horasTexto(n)}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
            {(maxDesde[inicio] || 1) < MAX_HORAS && (
              <p className="text-sm text-muted">
                {(maxDesde[inicio] || 1) === 1
                  ? `Desde las ${inicio} solo queda 1 hora libre: la siguiente está ocupada o la sede cierra.`
                  : `Desde las ${inicio} solo quedan ${maxDesde[inicio]} horas seguidas libres.`}
              </p>
            )}
          </div>
        )}

        {inicio && (
          <div className="grid gap-1 rounded-2xl bg-surface-secondary p-4" aria-live="polite">
            <p className="font-semibold">{fechaLarga(fecha)}</p>
            <p className="tabular-nums text-muted">{inicio} – {fin} · {horasTexto(horas)}</p>
            <p className="mt-1 flex items-baseline justify-between gap-2">
              <span className="text-muted">Total</span>
              <strong className="text-xl tabular-nums">{precio(Number(cancha.precioHora) * horas)}</strong>
            </p>
          </div>
        )}

        {envio.error && (
          <div className="grid gap-1">
            <Aviso error={envio.error} />
            {envio.error.errores?.length > 0 && (
              <ul className="list-disc ps-6 text-sm text-muted">{envio.error.errores.map((e) => <li key={e.campo}>{e.campo}: {e.mensaje}</li>)}</ul>
            )}
          </div>
        )}
      </Modal.Body>

      <Modal.Footer className="flex-wrap">
        <PieReserva usuario={usuario} sede={sede} cancha={cancha} listo={!!inicio} enviando={envio.enviando} onReservar={reservar} onCerrar={onCerrar} />
      </Modal.Footer>
    </>
  );
}

// Tira de días: hoy y los 13 siguientes. Se desplaza en horizontal en pantallas estrechas.
function Dias({ desde, fecha, onElegir }) {
  const dias = Array.from({ length: DIAS_VISIBLES }, (_, i) => sumarDias(desde, i));
  return (
    <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2 [scrollbar-width:thin]">
      {dias.map((d) => {
        const { semana, dia, mes } = partesFecha(d);
        const activo = d === fecha;
        return (
          <button key={d} type="button" aria-pressed={activo} aria-label={fechaLarga(d)} onClick={() => onElegir(d)}
            className={`grid w-16 shrink-0 justify-items-center gap-0.5 rounded-xl border py-2 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
              activo ? "border-accent bg-accent text-accent-foreground" : "border-border bg-surface hover:border-accent"}`}>
            <span className={`text-xs ${activo ? "" : "text-muted"}`}>{diaRelativo(d) ?? semana}</span>
            <span className="text-lg font-bold leading-none tabular-nums">{dia}</span>
            <span className={`text-xs ${activo ? "" : "text-muted"}`}>{mes}</span>
          </button>
        );
      })}
    </div>
  );
}

function PieReserva({ usuario, sede, cancha, listo, enviando, onReservar, onCerrar }) {
  if (!usuario) {
    return (
      <>
        <p className="me-auto text-sm text-muted">Necesitas una cuenta para reservar.</p>
        <BotonLink to="/login" state={{ desde: `/sedes/${sede.id}?cancha=${cancha.id}` }}>Inicia sesión para reservar</BotonLink>
      </>
    );
  }
  if (usuario.rol === "admin") {
    return (
      <>
        <p className="me-auto text-sm text-muted">Las cuentas de admin no hacen reservas. Entra con una cuenta de cliente.</p>
        <Boton variante="secundario" onPress={onCerrar}>Cerrar</Boton>
      </>
    );
  }
  return (
    <>
      {!listo && <p className="me-auto text-sm text-muted">Elige un día y una hora.</p>}
      <Boton variante="secundario" onPress={onCerrar} isDisabled={enviando}>Cancelar</Boton>
      <Boton onPress={onReservar} isDisabled={!listo} cargando={enviando}>Confirmar reserva</Boton>
    </>
  );
}

function Confirmada({ reserva, sede, cancha, onCerrar }) {
  return (
    <>
      <Modal.Header className="items-center text-center">
        <span className="mb-1 grid size-14 place-items-center rounded-full bg-success-soft text-success"><Icon name="check" size={28} /></span>
        <Modal.Heading>¡Reserva confirmada!</Modal.Heading>
      </Modal.Header>
      <Modal.Body>
        <dl className="grid gap-2 rounded-2xl bg-surface-secondary p-4">
          {[
            ["Sede", sede.nombre],
            ["Cancha", `${cancha.nombre} · ${nombreDeporte(cancha.deporte)}`],
            ["Día", reserva.fecha ? fechaLarga(reserva.fecha) : "—"],
            ["Hora", `${hora(reserva.horaInicio)} – ${hora(reserva.horaFin)}`],
            ["Total", precio(reserva.total)],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4">
              <dt className="text-muted">{k}</dt>
              <dd className="text-end font-medium tabular-nums [overflow-wrap:anywhere]">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-center text-sm text-muted">Te enviamos un email con los datos. Puedes cancelarla hasta 2 horas antes.</p>
      </Modal.Body>
      <Modal.Footer>
        <Boton variante="secundario" onPress={onCerrar}>Cerrar</Boton>
        <BotonLink to="/mis-reservas">Ver mis reservas</BotonLink>
      </Modal.Footer>
    </>
  );
}
