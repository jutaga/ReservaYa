// Piezas compartidas por todos los tests. Se ejecutan con `npm test`, que carga .env.test:
// BD `reservaya_test` (se vacía en cada archivo) y emails con jsonTransport (no salen).
import request from "supertest";
import app from "../app.js";
import db from "../config/db.js";
import { Cancha, Sede, Usuario } from "../models/index.js";

export const PASSWORD = "password123";
let n = 0;

// Borra y crea todas las tablas. Se niega a tocar una BD que no sea de test:
// con el .env normal, sync({ force: true }) borraría tus datos.
export async function limpiarBD() {
  const nombre = db.getDatabaseName();
  if (!nombre.endsWith("_test")) {
    throw new Error(`limpiarBD: la BD "${nombre}" no es de test. Ejecuta los tests con npm test.`);
  }
  await db.sync({ force: true });
}

export const cerrarBD = () => db.close();

export function crearUsuario(datos = {}) {
  n++;
  return Usuario.create({
    nombre: `Usuario ${n}`,
    email: `u${n}@ejemplo.test`,
    password: PASSWORD,
    rol: "cliente",
    confirmado: true,
    ...datos,
  });
}

export const crearAdmin = (datos = {}) => crearUsuario({ rol: "admin", ...datos });

// Un agente de supertest con la sesión iniciada: guarda la cookie y la manda en cada petición.
export async function agenteDe(usuario, password = PASSWORD) {
  const agente = request.agent(app);
  const res = await agente.post("/api/auth/login").send({ email: usuario.email, password });
  if (res.status !== 200)
    throw new Error(`agenteDe: el login de ${usuario.email} respondió ${res.status}`);
  return agente;
}

export function crearSede(admin, datos = {}) {
  n++;
  return Sede.create({
    nombre: `Sede ${n}`,
    direccion: `Calle ${n} # 1-2`,
    ciudad: "Medellín",
    horaApertura: "08:00",
    horaCierre: "22:00",
    usuarioId: admin.id,
    ...datos,
  });
}

export function crearCancha(sede, datos = {}) {
  n++;
  return Cancha.create({
    nombre: `Cancha ${n}`,
    deporte: "futbol5",
    precioHora: "90000.00",
    activa: true,
    sedeId: sede.id,
    ...datos,
  });
}

export { app, request };
