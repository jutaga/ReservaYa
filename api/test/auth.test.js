// Sprint 1: registro, confirmación, login, perfil y logout (RY-11, RY-19, RY-26, RY-32)
import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { Usuario } from "../models/index.js";
import { app, request, limpiarBD, cerrarBD, crearUsuario, agenteDe, PASSWORD } from "./helpers.js";

before(limpiarBD);
after(cerrarBD);

const sinDatosSensibles = (u) => {
  for (const campo of ["password", "token", "versionToken"])
    assert.equal(u[campo], undefined, `no debería salir ${campo}`);
};

describe("POST /api/auth/registro", () => {
  test("crea la cuenta sin confirmar y con token (el email no sale en los tests)", async () => {
    const res = await request(app)
      .post("/api/auth/registro")
      .send({ nombre: "Nueva Persona", email: "nueva@ejemplo.test", password: PASSWORD });
    assert.equal(res.status, 201);
    assert.ok(res.body.mensaje);
    const u = await Usuario.findOne({ where: { email: "nueva@ejemplo.test" } });
    assert.equal(u.confirmado, false);
    assert.ok(u.token);
    assert.notEqual(u.password, PASSWORD, "el password se guarda hasheado");
  });

  test("email repetido → 409", async () => {
    const u = await crearUsuario();
    const res = await request(app)
      .post("/api/auth/registro")
      .send({ nombre: "Otra", email: u.email, password: PASSWORD });
    assert.equal(res.status, 409);
    assert.ok(res.body.error);
  });

  test("datos inválidos → 400 con errores por campo", async () => {
    const res = await request(app)
      .post("/api/auth/registro")
      .send({ nombre: "", email: "no-es-email", password: "corta" });
    assert.equal(res.status, 400);
    const campos = res.body.errores.map((e) => e.campo);
    for (const c of ["nombre", "email", "password"])
      assert.ok(campos.includes(c), `falta el error de ${c}`);
  });
});

describe("POST /api/auth/confirmar/:token", () => {
  test("confirma la cuenta y borra el token; un token inválido → 400", async () => {
    const u = await crearUsuario({ confirmado: false, token: "tokendeprueba123" });
    const res = await request(app).post("/api/auth/confirmar/tokendeprueba123");
    assert.equal(res.status, 200);
    await u.reload();
    assert.equal(u.confirmado, true);
    assert.equal(u.token, null);

    const otra = await request(app).post("/api/auth/confirmar/tokendeprueba123");
    assert.equal(otra.status, 400);
  });
});

describe("POST /api/auth/login", () => {
  test("login correcto → 200 con cookie httpOnly y sin datos sensibles", async () => {
    const u = await crearUsuario();
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: u.email, password: PASSWORD });
    assert.equal(res.status, 200);
    assert.equal(res.body.usuario.email, u.email);
    sinDatosSensibles(res.body.usuario);
    const cookie = res.headers["set-cookie"]?.find((c) => c.startsWith("token="));
    assert.ok(cookie, "falta la cookie token");
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=Strict/i);
  });

  test("password incorrecta o email inexistente → 401", async () => {
    const u = await crearUsuario();
    const mala = await request(app)
      .post("/api/auth/login")
      .send({ email: u.email, password: "otraClave99" });
    assert.equal(mala.status, 401);
    const nadie = await request(app)
      .post("/api/auth/login")
      .send({ email: "nadie@ejemplo.test", password: PASSWORD });
    assert.equal(nadie.status, 401);
    assert.equal(
      mala.body.error,
      nadie.body.error,
      "el mensaje no debe revelar si el email existe",
    );
  });

  test("cuenta sin confirmar → 403", async () => {
    const u = await crearUsuario({ confirmado: false });
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: u.email, password: PASSWORD });
    assert.equal(res.status, 403);
  });
});

describe("GET /api/auth/perfil y POST /api/auth/logout", () => {
  test("con sesión → 200 con sus datos; sin cookie → 401", async () => {
    const u = await crearUsuario();
    const agente = await agenteDe(u);
    const res = await agente.get("/api/auth/perfil");
    assert.equal(res.status, 200);
    assert.equal(res.body.usuario.email, u.email);
    sinDatosSensibles(res.body.usuario);

    assert.equal((await request(app).get("/api/auth/perfil")).status, 401);
  });

  test("tras el logout, el token anterior deja de servir", async () => {
    const u = await crearUsuario();
    const agente = await agenteDe(u);
    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: u.email, password: PASSWORD });
    const tokenViejo = login.headers["set-cookie"]
      .find((c) => c.startsWith("token="))
      .split(";")[0];

    const res = await agente.post("/api/auth/logout");
    assert.equal(res.status, 200);
    const reusar = await request(app).get("/api/auth/perfil").set("Cookie", tokenViejo);
    assert.equal(reusar.status, 401);
  });
});
