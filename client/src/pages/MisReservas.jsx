import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Card, Chip, Skeleton, Tabs, toast } from "@heroui/react";
import { api } from "../api.js";
import { nombreDeporte, precio } from "../sedes.js";
import { ESTADOS, MINUTOS_CANCELAR, duracion, fechaLarga, horasTexto, minutosHasta, partesFecha, diaRelativo } from "../reservas.js";
import { Aviso, BotonLink, Boton, Confirmar, Icon } from "../components/ui.jsx";

const TIPOS = [
  { id: "proximas", texto: "Próximas" },
  { id: "pasadas", texto: "Pasadas" },
];

// Mis reservas (RY-53): GET /api/reservas/mias?tipo=proximas|pasadas y PATCH /api/reservas/:id/cancelar
export default function MisReservas() {
  const [params, setParams] = useSearchParams();
  const tipo = params.get("tipo") === "pasadas" ? "pasadas" : "proximas";
  const [estado, setEstado] = useState({ cargando: true });
  const [cancelar, setCancelar] = useState(null);

  useEffect(() => {
    const ctrl = new AbortController();
    setEstado({ cargando: true });
    api(`/reservas/mias?tipo=${tipo}`, { signal: ctrl.signal })
      .then((data) => {
        if (!Array.isArray(data)) {
          console.warn("[contrato] GET /api/reservas/mias debería devolver un array de reservas");
          throw Object.assign(new Error("La respuesta no es una lista de reservas."),
            { contrato: "GET /api/reservas/mias debería responder un array: [{ id, fecha, horaInicio, horaFin, total, estado, cancha: { nombre, deporte, sede: {...} } }]." });
        }
        if (data.some((r) => !r.cancha?.sede)) console.warn("[contrato] GET /api/reservas/mias: cada reserva debería incluir cancha.sede");
        setEstado({ reservas: data });
      })
      .catch((error) => { if (error.name !== "AbortError") setEstado({ error }); });
    return () => ctrl.abort();
  }, [tipo]);

  const pedirCancelar = (r) => setCancelar({
    titulo: "¿Cancelar la reserva?",
    texto: `${r.cancha?.sede?.nombre ?? "Sede"} · ${r.cancha?.nombre ?? "Cancha"}, el ${fechaLarga(r.fecha, { enFrase: true })} de ${r.horaInicio} a ${r.horaFin}. El horario quedará libre para otras personas.`,
    accion: "Cancelar reserva",
    cancelar: "Mantenerla", // "Cancelar" junto a "Cancelar reserva" confundiría
    alConfirmar: async () => {
      try {
        const nueva = await api(`/reservas/${r.id}/cancelar`, { method: "PATCH" });
        if (nueva.estado !== "cancelada") console.warn('[contrato] PATCH /api/reservas/:id/cancelar debería devolver la reserva con estado "cancelada"');
        setEstado((e) => ({ reservas: e.reservas.map((x) => (x.id === r.id ? { ...x, estado: "cancelada" } : x)) }));
        toast.success("Reserva cancelada. El horario vuelve a estar libre.");
      } catch (error) {
        toast.danger(error.message);
      }
    },
  });

  const { cargando, reservas, error } = estado;

  return (
    <div className="contenedor py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Mis reservas</h1>
          <p className="text-muted">Puedes cancelar una reserva hasta 2 horas antes de que empiece.</p>
        </div>
        <BotonLink to="/sedes" variante="secundario"><Icon name="search" size={16} /> Reservar otra cancha</BotonLink>
      </div>

      <Tabs className="mt-6" selectedKey={tipo} onSelectionChange={(k) => setParams(k === "proximas" ? {} : { tipo: k })}>
        <Tabs.ListContainer className="max-w-sm">
          <Tabs.List aria-label="Tipo de reservas">
            {TIPOS.map((t) => (
              <Tabs.Tab key={t.id} id={t.id}>{t.texto}<Tabs.Indicator /></Tabs.Tab>
            ))}
          </Tabs.List>
        </Tabs.ListContainer>
        {TIPOS.map((t) => (
          <Tabs.Panel key={t.id} id={t.id} className="pt-5">
            {error && <Aviso error={error} />}
            {cargando && <div className="grid gap-3">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}</div>}
            {reservas?.length === 0 && <SinReservas tipo={tipo} />}
            {reservas?.length > 0 && (
              <ul className="grid gap-3">
                {reservas.map((r) => <FilaReserva key={r.id} reserva={r} proxima={tipo === "proximas"} onCancelar={() => pedirCancelar(r)} />)}
              </ul>
            )}
          </Tabs.Panel>
        ))}
      </Tabs>

      <Confirmar pedir={cancelar} onCerrar={() => setCancelar(null)} />
    </div>
  );
}

function SinReservas({ tipo }) {
  const proximas = tipo === "proximas";
  return (
    <Card className="grid justify-items-center gap-2 px-6 py-14 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-surface-secondary text-muted"><Icon name="calendar" size={26} /></span>
      <h2 className="text-xl font-semibold">{proximas ? "No tienes reservas próximas" : "Todavía no tienes reservas pasadas"}</h2>
      <p className="text-muted">{proximas ? "Busca una sede, elige cancha y hora, y reserva en un momento." : "Aquí aparecerán los partidos que ya jugaste."}</p>
      {proximas && <BotonLink to="/sedes" className="mt-2">Buscar sedes</BotonLink>}
    </Card>
  );
}

function FilaReserva({ reserva: r, proxima, onCancelar }) {
  const { semana, dia, mes } = partesFecha(r.fecha);
  const cancelada = r.estado === "cancelada";
  // Una reserva pasada que no se canceló ya se jugó: "Confirmada" ahí confunde
  const estado = !proxima && !cancelada ? { texto: "Jugada", color: "default" } : ESTADOS[r.estado] ?? { texto: r.estado, color: "default" };
  const sede = r.cancha?.sede;
  const aTiempo = minutosHasta(r) >= MINUTOS_CANCELAR;

  return (
    <li>
      <Card className={`flex-row flex-wrap items-center gap-4 p-4 ${cancelada ? "opacity-70" : ""}`}>
        <div className={`grid w-16 shrink-0 justify-items-center rounded-xl py-2 ${cancelada ? "bg-surface-secondary text-muted" : "bg-accent-soft text-accent-soft-foreground"}`}
          aria-hidden="true">
          <span className="text-xs">{diaRelativo(r.fecha) ?? semana}</span>
          <span className="text-2xl font-bold leading-none tabular-nums">{dia}</span>
          <span className="text-xs">{mes}</span>
        </div>

        <div className="min-w-0 flex-1 basis-40">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-semibold [overflow-wrap:anywhere]">
              {sede ? <Link to={`/sedes/${sede.id}`} className="hover:text-accent hover:underline">{sede.nombre}</Link> : "Sede"}
            </h2>
            <Chip size="sm" variant="soft" color={estado.color}>{estado.texto}</Chip>
          </div>
          <p className="text-sm">
            <span className="sr-only">{fechaLarga(r.fecha)}, </span>
            <span className={`tabular-nums ${cancelada ? "line-through" : ""}`}>{r.horaInicio} – {r.horaFin}</span>
            <span className="text-muted"> · {horasTexto(duracion(r))} · {r.cancha?.nombre}{r.cancha?.deporte ? ` (${nombreDeporte(r.cancha.deporte)})` : ""}</span>
          </p>
          {sede && <p className="flex items-center gap-1 text-sm text-muted"><Icon name="pin" size={14} /> {sede.direccion}, {sede.ciudad}</p>}
        </div>

        <div className="flex items-center gap-3 max-sm:w-full max-sm:justify-between">
          <strong className="tabular-nums">{precio(r.total)}</strong>
          {proxima && !cancelada && (aTiempo
            ? <Boton variante="secundario" size="sm" onPress={onCancelar} aria-label={`Cancelar la reserva del ${fechaLarga(r.fecha, { enFrase: true })} a las ${r.horaInicio}`}>Cancelar</Boton>
            : <span className="text-xs text-muted">Ya no se puede cancelar</span>)}
        </div>
      </Card>
    </li>
  );
}
