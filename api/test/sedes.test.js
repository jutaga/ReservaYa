// Sprint 2: sedes y canchas del admin, catálogo público y detalle (RY-41, RY-43, RY-44, RY-45)
import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { Cancha, Sede } from "../models/index.js";
import {
  app,
  request,
  limpiarBD,
  cerrarBD,
  crearUsuario,
  crearAdmin,
  agenteDe,
  crearSede,
  crearCancha,
} from "./helpers.js";

before(limpiarBD);
after(cerrarBD);

const sedeValida = {
  nombre: "Club Nuevo",
  direccion: "Calle 1 # 2-3",
  ciudad: "Cali",
  horaApertura: "08:00",
  horaCierre: "22:00",
};

describe("Sedes del admin (RY-41)", () => {
  let admin, otroAdmin, agente, agenteOtro;
  before(async () => {
    admin = await crearAdmin();
    otroAdmin = await crearAdmin();
    agente = await agenteDe(admin);
    agenteOtro = await agenteDe(otroAdmin);
  });

  test("crear → 201, queda a nombre del admin aunque el body diga otra cosa", async () => {
    const res = await agente.post("/api/sedes").send({ ...sedeValida, usuarioId: otroAdmin.id });
    assert.equal(res.status, 201);
    const sede = await Sede.findByPk(res.body.id);
    assert.equal(sede.usuarioId, admin.id);
  });

  test("sin sesión → 401; con sesión de cliente → 403", async () => {
    assert.equal((await request(app).post("/api/sedes").send(sedeValida)).status, 401);
    const cliente = await agenteDe(await crearUsuario());
    assert.equal((await cliente.post("/api/sedes").send(sedeValida)).status, 403);
  });

  test("hora con formato inválido o cierre antes de la apertura → 400", async () => {
    const mal = await agente.post("/api/sedes").send({ ...sedeValida, horaApertura: "8:00" });
    assert.equal(mal.status, 400);
    const alReves = await agente
      .post("/api/sedes")
      .send({ ...sedeValida, horaApertura: "22:00", horaCierre: "08:00" });
    assert.equal(alReves.status, 400);
    assert.ok(alReves.body.errores.some((e) => e.campo === "horaCierre"));
  });

  test("editar o borrar la sede de otro admin → 403; inexistente → 404", async () => {
    const ajena = await crearSede(otroAdmin);
    assert.equal((await agente.put(`/api/sedes/${ajena.id}`).send(sedeValida)).status, 403);
    assert.equal((await agente.delete(`/api/sedes/${ajena.id}`)).status, 403);
    assert.equal((await agente.put("/api/sedes/999999").send(sedeValida)).status, 404);
    assert.equal((await agente.delete("/api/sedes/abc")).status, 404);
  });

  test("borrar una sede propia borra también sus canchas (CASCADE)", async () => {
    const sede = await crearSede(admin);
    const cancha = await crearCancha(sede);
    assert.equal((await agente.delete(`/api/sedes/${sede.id}`)).status, 200);
    assert.equal(await Cancha.findByPk(cancha.id), null);
  });

  test("GET /api/admin/sedes solo trae las propias, con sus canchas", async () => {
    const mia = await crearSede(admin);
    await crearCancha(mia);
    await crearSede(otroAdmin);
    const res = await agente.get("/api/admin/sedes");
    assert.equal(res.status, 200);
    assert.ok(res.body.every((s) => s.usuarioId === admin.id));
    assert.ok(Array.isArray(res.body.find((s) => s.id === mia.id).canchas));
    assert.equal(
      (await agenteOtro.get("/api/admin/sedes")).body.some((s) => s.id === mia.id),
      false,
    );
  });
});

describe("Canchas del admin (RY-43)", () => {
  let admin, agente, sede, agenteOtro;
  before(async () => {
    admin = await crearAdmin();
    agente = await agenteDe(admin);
    sede = await crearSede(admin);
    agenteOtro = await agenteDe(await crearAdmin());
  });

  test("crear → 201 con precio DECIMAL; deporte o precio inválidos → 400", async () => {
    const ok = await agente
      .post(`/api/sedes/${sede.id}/canchas`)
      .send({ nombre: "Pista 1", deporte: "padel", precioHora: 60000 });
    assert.equal(ok.status, 201);
    assert.equal(ok.body.sedeId, sede.id);
    assert.equal(Number(ok.body.precioHora), 60000);
    assert.equal(
      (
        await agente
          .post(`/api/sedes/${sede.id}/canchas`)
          .send({ nombre: "X", deporte: "golf", precioHora: 1 })
      ).status,
      400,
    );
    assert.equal(
      (
        await agente
          .post(`/api/sedes/${sede.id}/canchas`)
          .send({ nombre: "X", deporte: "tenis", precioHora: 0 })
      ).status,
      400,
    );
  });

  test("otro admin no puede crear, editar ni borrar canchas de esta sede → 403", async () => {
    const cancha = await crearCancha(sede);
    assert.equal(
      (
        await agenteOtro
          .post(`/api/sedes/${sede.id}/canchas`)
          .send({ nombre: "X", deporte: "tenis", precioHora: 1 })
      ).status,
      403,
    );
    assert.equal(
      (
        await agenteOtro
          .put(`/api/canchas/${cancha.id}`)
          .send({ nombre: "X", deporte: "tenis", precioHora: 1 })
      ).status,
      403,
    );
    assert.equal((await agenteOtro.delete(`/api/canchas/${cancha.id}`)).status, 403);
  });

  test("editar y borrar la propia → 200", async () => {
    const cancha = await crearCancha(sede);
    const put = await agente
      .put(`/api/canchas/${cancha.id}`)
      .send({ nombre: "Renombrada", deporte: "tenis", precioHora: "75000.50", activa: false });
    assert.equal(put.status, 200);
    assert.equal(put.body.nombre, "Renombrada");
    assert.equal(put.body.activa, false);
    assert.equal((await agente.delete(`/api/canchas/${cancha.id}`)).status, 200);
    assert.equal((await agente.delete(`/api/canchas/${cancha.id}`)).status, 404);
  });
});

describe("Catálogo público GET /api/sedes (RY-44)", () => {
  before(async () => {
    const admin = await crearAdmin();
    // Sedes con un prefijo propio para filtrarlas con q y no depender de las de otros tests
    const a = await crearSede(admin, { nombre: "CAT Bravo", ciudad: "Medellín" });
    await crearCancha(a, { deporte: "padel", precioHora: "60000.00" });
    await crearCancha(a, { deporte: "tenis", precioHora: "9000.00" });
    await crearCancha(a, { deporte: "futbol5", precioHora: "5000.00", activa: false }); // inactiva y más barata: no cuenta
    const b = await crearSede(admin, { nombre: "CAT Alfa", ciudad: "Cali" });
    await crearCancha(b, { deporte: "futbol5", precioHora: "80000.00" });
    const c = await crearSede(admin, {
      nombre: "CAT Charlie (sin canchas activas)",
      ciudad: "Cali",
    });
    await crearCancha(c, { activa: false });
  });

  const get = (qs) => request(app).get(`/api/sedes?${qs}`);

  test("solo sedes con canchas activas, ordenadas por nombre y con los campos del contrato", async () => {
    const res = await get("q=CAT");
    assert.equal(res.status, 200);
    assert.deepEqual(
      res.body.sedes.map((s) => s.nombre),
      ["CAT Alfa", "CAT Bravo"],
    );
    assert.equal(res.body.total, 2);
    assert.deepEqual(Object.keys(res.body.sedes[0]).sort(), [
      "ciudad",
      "deportes",
      "id",
      "imagen",
      "nombre",
      "precioDesde",
    ]);
  });

  test("deportes de todas las canchas activas y precioDesde comparado como número (RY-82)", async () => {
    const bravo = (await get("q=CAT Bravo&deporte=padel")).body.sedes[0];
    assert.deepEqual(
      [...bravo.deportes].sort(),
      ["padel", "tenis"],
      "con deporte=padel también salen los demás deportes",
    );
    assert.equal(
      bravo.precioDesde,
      "9000.00",
      "9000 < 60000 aunque como texto sea mayor; la inactiva de 5000 no cuenta",
    );
  });

  test("filtros combinables: ciudad sin importar mayúsculas y tildes, deporte", async () => {
    assert.deepEqual(
      (await get("q=CAT&ciudad=medellin")).body.sedes.map((s) => s.nombre),
      ["CAT Bravo"],
    );
    assert.deepEqual(
      (await get("q=CAT&ciudad=CALI&deporte=futbol5")).body.sedes.map((s) => s.nombre),
      ["CAT Alfa"],
    );
    assert.equal((await get("q=CAT&deporte=baloncesto")).body.total, 0);
  });

  test("paginación sin repetidas y página fuera de rango vacía", async () => {
    const p1 = (await get("q=CAT&limite=1&pagina=1")).body;
    const p2 = (await get("q=CAT&limite=1&pagina=2")).body;
    assert.equal(p1.paginas, 2);
    assert.notEqual(p1.sedes[0].id, p2.sedes[0].id);
    const fuera = (await get("q=CAT&limite=1&pagina=9")).body;
    assert.deepEqual(fuera.sedes, []);
    assert.equal(fuera.total, 2);
  });

  test("parámetros inválidos → 400", async () => {
    for (const qs of ["pagina=0", "pagina=abc", "limite=51", "deporte=golf", "pagina=1&pagina=2"]) {
      assert.equal((await get(qs)).status, 400, qs);
    }
  });
});

describe("Detalle público GET /api/sedes/:id (RY-45)", () => {
  test("sin sesión: la sede con sus canchas activas y del admin solo el nombre", async () => {
    const admin = await crearAdmin({ nombre: "Dueña Visible" });
    const sede = await crearSede(admin);
    await crearCancha(sede, { nombre: "B activa" });
    await crearCancha(sede, { nombre: "A inactiva", activa: false });
    const res = await request(app).get(`/api/sedes/${sede.id}`);
    assert.equal(res.status, 200);
    assert.deepEqual(
      res.body.canchas.map((c) => c.nombre),
      ["B activa"],
    );
    assert.deepEqual(res.body.usuario, { nombre: "Dueña Visible" });
    assert.equal(res.body.usuarioId, undefined);
  });

  test("inexistente o id no numérico → 404", async () => {
    assert.equal((await request(app).get("/api/sedes/999999")).status, 404);
    assert.equal((await request(app).get("/api/sedes/abc")).status, 404);
  });
});
