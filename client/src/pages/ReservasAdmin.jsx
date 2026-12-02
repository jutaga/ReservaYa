import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Button, Card, Chip, Input, Label, ListBox, Select, Skeleton, TextField } from "@heroui/react";
import { api } from "../api.js";
import { precio } from "../sedes.js";
import { ESTADOS, ahoraColombia, diaRelativo, fechaLarga, sumarDias } from "../reservas.js";
import { Aviso, Icon } from "../components/ui.jsx";

const TODAS = "todas";
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const CAMPOS_CLIENTE = ["nombre", "email", "telefono"];

// Reservas de mis sedes (RY-54): GET /api/admin/reservas?fecha=…&sedeId=…
// El día y la sede viven en la URL, así se puede volver atrás o compartir el enlace.
export default function ReservasAdmin() {
  const [params, setParams] = useSearchParams();
  const hoy = ahoraColombia().fecha;
  const fecha = FECHA.test(params.get("fecha") ?? "") ? params.get("fecha") : hoy;
  const sedeId = params.get("sedeId") ?? TODAS;
  const [sedes, setSedes] = useState([]);
  const [estado, setEstado] = useState({ cargando: true });

  const cambiar = (cambios) => {
    const p = { fecha, sedeId, ...cambios };
    setParams({ ...(p.fecha !== hoy && { fecha: p.fecha }), ...(p.sedeId !== TODAS && { sedeId: p.sedeId }) });
  };

  // Para el selector de sede (el mismo endpoint que el panel)
  useEffect(() => {
    api("/admin/sedes").then((s) => Array.isArray(s) && setSedes(s)).catch(() => {});
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    setEstado((e) => ({ ...e, cargando: true, error: null }));
    const q = new URLSearchParams({ fecha, ...(sedeId !== TODAS && { sedeId }) });
    api(`/admin/reservas?${q}`, { signal: ctrl.signal })
      .then((data) => {
        if (!Array.isArray(data)) {
          console.warn("[contrato] GET /api/admin/reservas debería devolver un array de reservas");
          throw Object.assign(new Error("La respuesta no es una lista de reservas."),
            { contrato: "GET /api/admin/reservas debería responder un array: [{ id, horaInicio, horaFin, total, estado, cancha: { nombre, sede: { id, nombre } }, usuario: { nombre, email, telefono } }]." });
        }
        const sobran = [...new Set(data.flatMap((r) => Object.keys(r.usuario ?? {}).filter((k) => !CAMPOS_CLIENTE.includes(k))))];
        if (sobran.length) console.warn(`[contrato] GET /api/admin/reservas: del cliente solo deberían salir nombre, email y telefono (sobran: ${sobran.join(", ")})`);
        setEstado({ reservas: data });
      })
      .catch((error) => { if (error.name !== "AbortError") setEstado({ error }); });
    return () => ctrl.abort();
  }, [fecha, sedeId]);

  const { cargando, reservas, error } = estado;

  // Agrupadas por sede y cancha (la API ya las manda en ese orden)
  const grupos = useMemo(() => {
    const porSede = new Map();
    for (const r of reservas ?? []) {
      const s = r.cancha?.sede ?? { id: "?", nombre: "Sede" };
      if (!porSede.has(s.id)) porSede.set(s.id, { sede: s, canchas: new Map() });
      const cs = porSede.get(s.id).canchas;
      const c = r.cancha ?? { id: "?", nombre: "Cancha" };
      if (!cs.has(c.id)) cs.set(c.id, { cancha: c, reservas: [] });
      cs.get(c.id).reservas.push(r);
    }
    return [...porSede.values()].map((g) => ({ ...g, canchas: [...g.canchas.values()] }));
  }, [reservas]);

  const confirmadas = (reservas ?? []).filter((r) => r.estado === "confirmada");
  const ingresos = confirmadas.reduce((t, r) => t + Number(r.total), 0);
  const canceladas = (reservas?.length ?? 0) - confirmadas.length;
  const relativo = diaRelativo(fecha);

  return (
    <div className="contenedor py-10">
      <Link to="/admin" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-foreground">
        <Icon name="arrowLeft" size={16} /> Mis sedes
      </Link>
      <div className="mt-2">
        <p className="text-sm font-semibold text-[var(--admin)]">Panel de admin</p>
        <h1 className="text-3xl font-bold">Reservas</h1>
        <p className="text-muted">Las reservas de tus sedes, día por día.</p>
      </div>

      <Card className="mt-6 flex-row flex-wrap items-end gap-3 p-4">
        <div className="flex items-end gap-1">
          <Button isIconOnly variant="secondary" aria-label="Día anterior" onPress={() => cambiar({ fecha: sumarDias(fecha, -1) })}>
            <Icon name="arrowLeft" size={16} />
          </Button>
          <TextField className="w-44" value={fecha} onChange={(v) => FECHA.test(v) && cambiar({ fecha: v })} variant="secondary">
            <Label>Día</Label>
            <Input type="date" />
          </TextField>
          <Button isIconOnly variant="secondary" aria-label="Día siguiente" onPress={() => cambiar({ fecha: sumarDias(fecha, 1) })}>
            <Icon name="arrowLeft" size={16} className="rotate-180" />
          </Button>
        </div>
        {fecha !== hoy && <Button variant="tertiary" onPress={() => cambiar({ fecha: hoy })}>Hoy</Button>}
        <Select className="min-w-56 flex-1 sm:max-w-72" variant="secondary" value={sedeId} onChange={(v) => cambiar({ sedeId: v ?? TODAS })}>
          <Label>Sede</Label>
          <Select.Trigger><Select.Value /><Select.Indicator /></Select.Trigger>
          <Select.Popover>
            <ListBox>
              <ListBox.Item id={TODAS} textValue="Todas mis sedes">Todas mis sedes<ListBox.ItemIndicator /></ListBox.Item>
              {sedes.map((s) => (
                <ListBox.Item key={s.id} id={String(s.id)} textValue={s.nombre}>{s.nombre}<ListBox.ItemIndicator /></ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>
      </Card>

      <div className="mt-6 flex flex-wrap items-baseline justify-between gap-2" aria-live="polite">
        <h2 className="text-xl font-semibold">{relativo ? `${relativo} · ` : ""}{fechaLarga(fecha)}</h2>
        {reservas && !cargando && reservas.length > 0 && (
          <p className="text-sm text-muted">
            {confirmadas.length === 1 ? "1 reserva" : `${confirmadas.length} reservas`} · <strong className="text-foreground tabular-nums">{precio(ingresos)}</strong>
            {canceladas > 0 && ` · ${canceladas} cancelada${canceladas === 1 ? "" : "s"}`}
          </p>
        )}
      </div>

      {error && <div className="mt-3"><Aviso error={error} /></div>}
      {cargando && !reservas && <div className="mt-3 grid gap-3">{Array.from({ length: 2 }, (_, i) => <Skeleton key={i} className="h-40 rounded-2xl" />)}</div>}

      {reservas && reservas.length === 0 && !cargando && (
        <Card className="mt-3 grid justify-items-center gap-2 px-6 py-14 text-center">
          <span className="grid size-14 place-items-center rounded-full bg-surface-secondary text-muted"><Icon name="calendar" size={26} /></span>
          <h3 className="text-lg font-semibold">No hay reservas este día</h3>
          <p className="text-muted">{sedeId === TODAS ? "Ninguna de tus sedes" : "Esta sede"} tiene reservas el {fechaLarga(fecha, { enFrase: true })}.</p>
        </Card>
      )}

      <div className={`mt-3 grid gap-5 ${cargando ? "opacity-60" : ""}`}>
        {grupos.map(({ sede, canchas }) => (
          <Card key={sede.id} className="gap-0 p-0">
            <Card.Header className="border-b border-separator px-5 py-4">
              <h3 className="text-lg font-semibold">{sede.nombre}</h3>
            </Card.Header>
            {canchas.map(({ cancha, reservas: rs }) => (
              <section key={cancha.id} className="border-b border-separator px-5 py-4 last:border-b-0" aria-label={`${sede.nombre}, ${cancha.nombre}`}>
                <h4 className="mb-2 flex items-center gap-2 font-semibold text-muted"><Icon name="court" size={16} /> {cancha.nombre}</h4>
                <ul className="grid gap-2">
                  {rs.map((r) => <FilaReservaAdmin key={r.id} reserva={r} />)}
                </ul>
              </section>
            ))}
          </Card>
        ))}
      </div>
    </div>
  );
}

function FilaReservaAdmin({ reserva: r }) {
  const estado = ESTADOS[r.estado] ?? { texto: r.estado, color: "default" };
  const cancelada = r.estado === "cancelada";
  const cli = r.usuario ?? {};
  return (
    <li className={`grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-1 rounded-xl bg-surface-secondary px-4 py-3 sm:grid-cols-[7rem_minmax(0,1fr)_auto] ${cancelada ? "opacity-70" : ""}`}>
      <span className={`font-semibold tabular-nums ${cancelada ? "line-through" : ""}`}>{r.horaInicio} – {r.horaFin}</span>
      <div className="min-w-0">
        <p className="font-medium [overflow-wrap:anywhere]">{cli.nombre ?? "Cliente"}</p>
        <p className="flex flex-wrap gap-x-3 text-sm text-muted">
          {cli.email && <a href={`mailto:${cli.email}`} className="hover:text-accent hover:underline [overflow-wrap:anywhere]">{cli.email}</a>}
          {cli.telefono ? <a href={`tel:${cli.telefono}`} className="hover:text-accent hover:underline">{cli.telefono}</a> : <span>Sin teléfono</span>}
        </p>
      </div>
      <div className="col-span-2 flex items-center gap-3 sm:col-span-1 sm:justify-end">
        <Chip size="sm" variant="soft" color={estado.color}>{estado.texto}</Chip>
        <strong className="tabular-nums">{precio(r.total)}</strong>
      </div>
    </li>
  );
}
