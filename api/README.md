# ReservaYa · API

API REST de ReservaYa: Express 5 + Sequelize + MySQL. **Solo responde JSON**, sin vistas.

El front ([`../client`](../client/README.md), en `http://localhost:5173`) la consume a través del proxy de Vite, así que no hace falta CORS.

## Arrancar

Requisitos: Node.js 22+, MySQL 8 con una base de datos vacía y una cuenta de Mailtrap (Email Testing).

```bash
npm install
cp .env.example .env   # rellena los valores (el .env nunca se sube a git)
npm run db:importar    # crea las tablas e importa los usuarios de prueba
npm run dev            # nodemon → http://localhost:3000
```

| Script                                  | Qué hace                                                                                          |
| --------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `npm run dev`                           | arranca con nodemon (se reinicia al guardar)                                                      |
| `npm start`                             | arranca con node                                                                                  |
| `npm run db:importar`                   | sincroniza las tablas e importa los usuarios de `seed/usuarios.js` (si ya existen, los reemplaza) |
| `npm run db:eliminar`                   | borra los usuarios de prueba; sus sedes se borran con ellos (`ON DELETE CASCADE`)                 |
| `npm run lint`                          | ESLint (variables sin usar, imports que faltan…)                                                  |
| `npm run format`                        | formatea con Prettier                                                                             |
| `npm run format:check`                  | comprueba el formato sin cambiar nada                                                             |
| `npm test`                              | tests automáticos (ver abajo)                                                                     |
| `npm run test:uno -- test/auth.test.js` | un solo archivo de tests                                                                          |

Variables del `.env` (ver `.env.example`):

| Grupo            | Variables                                                                                                                                                             |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Servidor         | `NODE_ENV` (`development` muestra el SQL en la consola), `PORT`, `BACKEND_URL`                                                                                        |
| Frontend         | `FRONTEND_URL` (sin `/` al final: los emails enlazan a `FRONTEND_URL/confirmar/<token>`)                                                                              |
| MySQL            | `MYSQL_BD_HOST`, `MYSQL_BD_PORT`, `MYSQL_BD_NAME`, `MYSQL_BD_USER`, `MYSQL_BD_PASSWORD`                                                                               |
| Email (Mailtrap) | `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASS`: cada quien usa las credenciales SMTP de su propio inbox de Mailtrap (Email Testing → Inboxes → SMTP Settings) |
| Autenticación    | `JWT_SECRET`: firma los JWT de la sesión. Cada quien genera el suyo con `node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"`                    |

### Usuarios de prueba

Los crea `npm run db:importar`, ya confirmados. Solo para desarrollo en local.

| Email                  | Contraseña    | Rol     |
| ---------------------- | ------------- | ------- |
| `admin@reservaya.test` | `password123` | admin   |
| `ana@reservaya.test`   | `password123` | cliente |
| `luis@reservaya.test`  | `password123` | cliente |

### Tests

Los escribe y mantiene QA (Claude): sirven para revisar cada tarea y para detectar si algo que ya funcionaba se rompe. No hace falta que los toques, pero puedes ejecutarlos cuando quieras.

- `npm test` carga `.env.test` antes que tu `.env`: usa la BD **`reservaya_test`**, que se vacía y se vuelve a crear en cada archivo. Tu BD de desarrollo no se toca.
- Hace falta crear esa BD una vez en MySQL: `CREATE DATABASE reservaya_test;`.
- Con `NODE_ENV=test` los emails usan `jsonTransport`: no salen hacia Mailtrap.
- Los tests usan `app.js` directamente con supertest, sin arrancar el servidor (no hace falta tener `npm run dev` corriendo).

## Estructura

```
config/        conexión a MySQL (Sequelize)
controllers/   lógica de cada endpoint (reciben req, responden res)
helpers/       funciones reutilizables (tokens, JWT, envío de emails…)
  plantillas/  HTML y texto de cada email
middleware/    protegerRuta, soloRol, sedePropia, validarCampos, errores
models/        modelos de Sequelize; models/index.js los carga y define las relaciones
routes/        routers de Express; routes/validaciones/ tiene las reglas de express-validator
seed/          datos de prueba (npm run db:importar / db:eliminar)
test/          tests automáticos (node:test + supertest); helpers.js tiene las piezas comunes
app.js         la app de Express: middlewares, routers y manejo de errores (sin arrancar)
index.js       conecta a MySQL y arranca app.js en el puerto
```

Orden de una ruta: **(`protegerRuta` → `soloRol` → `sedePropia`) → reglas de validación → `validarCampos` → controlador**.

```js
router.post("/registro", validarRegistro, validarCampos, registro);
router.put(
  "/:id",
  protegerRuta,
  soloRol("admin"),
  sedePropia,
  validarSede,
  validarCampos,
  actualizarSede,
);
```

## Endpoints

Todas las rutas van bajo `/api`. 🔓 = pública · 👤 = con sesión · 🛡️ = solo admin (y, con `:id`, solo el dueño de la sede).

### Hechos

| Método | Ruta                              | Acceso | Respuesta                                           |
| ------ | --------------------------------- | ------ | --------------------------------------------------- |
| GET    | `/api/salud`                      | 🔓     | 200 `{ "ok": true }`                                |
| POST   | `/api/auth/registro`              | 🔓     | 201 `{ mensaje }` y envía el email de confirmación  |
| POST   | `/api/auth/confirmar/:token`      | 🔓     | 200 `{ mensaje }` (sin body)                        |
| POST   | `/api/auth/login`                 | 🔓     | 200 `{ usuario }` y la cookie `token`               |
| POST   | `/api/auth/logout`                | 🔓     | 200 `{ mensaje }` y borra la cookie                 |
| GET    | `/api/auth/perfil`                | 👤     | 200 `{ usuario }` de la sesión                      |
| POST   | `/api/auth/olvide-password`       | 🔓     | 200 `{ mensaje }` (el mismo exista o no el email)   |
| GET    | `/api/auth/reset-password/:token` | 🔓     | 200 `{ "valido": true }` · 400 si el token no vale  |
| POST   | `/api/auth/reset-password/:token` | 🔓     | 200 `{ mensaje }`                                   |
| POST   | `/api/sedes`                      | 🛡️     | 201 la sede creada                                  |
| GET    | `/api/admin/sedes`                | 🛡️     | 200 `[sedes]` solo las mías, las más nuevas primero |
| PUT    | `/api/sedes/:id`                  | 🛡️     | 200 la sede actualizada                             |
| DELETE | `/api/sedes/:id`                  | 🛡️     | 200 `{ "mensaje": "Sede eliminada" }`               |

Body de una sede: `{ "nombre", "direccion", "ciudad", "telefono", "horaApertura": "08:00", "horaCierre": "23:00" }` (`telefono` opcional). MySQL devuelve las horas con segundos (`"08:00:00"`).

### Pendientes

| Sprint | Método       | Ruta                                               | Acceso | Respuesta                                                    |
| ------ | ------------ | -------------------------------------------------- | ------ | ------------------------------------------------------------ |
| 2      | POST         | `/api/sedes/:sedeId/canchas`                       | 🛡️     | 201 la cancha creada                                         |
| 2      | PUT · DELETE | `/api/canchas/:id`                                 | 🛡️     | 200 la cancha / `{ mensaje }`                                |
| 2      | POST         | `/api/sedes/:id/imagen`                            | 🛡️     | 200 `{ "imagen": "/uploads/…" }` (multipart, campo `imagen`) |
| 2      | GET          | `/api/sedes?ciudad&deporte&q&pagina&limite`        | 🔓     | 200 `{ sedes, total, pagina, paginas }`                      |
| 2      | GET          | `/api/sedes/:id`                                   | 🔓     | 200 la sede con sus canchas activas                          |
| 3      | GET          | `/api/canchas/:id/disponibilidad?fecha=AAAA-MM-DD` | 🔓     | 200 los turnos libres del día                                |
| 3      | POST         | `/api/reservas`                                    | 👤     | 201 la reserva (409 si el turno está ocupado)                |
| 3      | GET          | `/api/reservas/mias?tipo=proximas\|pasadas`        | 👤     | 200 `[reservas]`                                             |
| 3      | PATCH        | `/api/reservas/:id/cancelar`                       | 👤     | 200 la reserva cancelada (hasta 2 h antes)                   |
| 3      | GET          | `/api/admin/reservas?fecha&sedeId`                 | 🛡️     | 200 `[reservas]` de mis sedes                                |

Los códigos de error de cada ruta siguen las reglas de abajo.

---

## 1. Reglas de las rutas

| Regla                                  | Bien                              | Mal                                     |
| -------------------------------------- | --------------------------------- | --------------------------------------- |
| Todo bajo `/api`                       | `/api/sedes`                      | `/sedes`                                |
| Recursos con **sustantivos en plural** | `/api/sedes`, `/api/reservas`     | `/api/crearSede`, `/api/getReservas`    |
| El **método HTTP** dice la acción      | `DELETE /api/sedes/:id`           | `POST /api/sedes/borrar/:id`            |
| Minúsculas y guiones                   | `/api/auth/olvide-password`       | `/api/auth/olvidePassword`              |
| Id del recurso en la ruta              | `/api/canchas/:id`                | `/api/canchas?id=5`                     |
| Filtros y paginación en la query       | `/api/sedes?ciudad=Cali&pagina=2` | `/api/sedes/Cali/2`                     |
| Recurso hijo bajo su padre             | `POST /api/sedes/:sedeId/canchas` | `POST /api/canchas` con `sedeId` suelto |

### Qué método usar

| Método   | Para                                              | Body        | Ejemplo                                                                                    |
| -------- | ------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------ |
| `GET`    | leer (nunca cambia datos)                         | no          | `GET /api/sedes/:id`                                                                       |
| `POST`   | crear, o una acción que no es CRUD                | normalmente | `POST /api/reservas`, `POST /api/auth/login`, `POST /api/auth/confirmar/:token` (sin body) |
| `PUT`    | actualizar un recurso con todos sus campos        | sí          | `PUT /api/sedes/:id`                                                                       |
| `PATCH`  | cambiar **una parte** o hacer una acción sobre él | opcional    | `PATCH /api/reservas/:id/cancelar`                                                         |
| `DELETE` | borrar                                            | no          | `DELETE /api/canchas/:id`                                                                  |

---

## 2. Formato de las respuestas

Solo hay **tres formas**. El front se basa en ellas: si respondes otra cosa, muestra el aviso _"respuesta fuera de contrato"_.

### ✅ Éxito: el dato o un mensaje

```jsonc
// Un recurso → el objeto
{ "id": "…", "nombre": "Club El Poblado", "ciudad": "Medellín" }

// Varios recursos → el array
[ { "id": "…" }, { "id": "…" } ]

// Listado paginado → objeto con los datos y la paginación
{ "sedes": [ … ], "total": 23, "pagina": 1, "paginas": 3 }

// Acción sin dato que devolver → mensaje
{ "mensaje": "Cuenta creada. Revisa tu email para confirmarla" }
```

### ❌ Error general: `error` (en singular, un texto)

```json
{ "error": "Ese email ya está registrado" }
```

### ❌ Error de validación (solo 400): `errores` (en plural, una lista por campo)

```json
{
  "errores": [
    { "campo": "email", "mensaje": "Email no válido" },
    { "campo": "password", "mensaje": "Mínimo 8 caracteres" }
  ]
}
```

> **Regla para no confundirse:** `errores` solo lo produce `validarCampos` con status 400.
> Cualquier otro error (401, 403, 404, 409, 500…) usa `{ "error": "..." }`, aunque se refiera a un campo.
> Ejemplo: el email duplicado es un **409 `{ error }`**, no un `errores` con `campo: "email"`.

---

## 3. Códigos de éxito

| Código          | Cuándo                                    | Ejemplo                                                                              |
| --------------- | ----------------------------------------- | ------------------------------------------------------------------------------------ |
| **200** OK      | leer, actualizar, borrar, login, acciones | `GET /api/sedes`, `PUT /api/sedes/:id`, `DELETE` → `{ "mensaje": "Sede eliminada" }` |
| **201** Created | se **creó** algo nuevo en la BD           | `POST /api/auth/registro`, `POST /api/reservas`                                      |

- `res.json(...)` responde 200 por defecto. Para crear, usa `res.status(201).json(...)`.
- **No usamos 204** (sin contenido): el front siempre espera un JSON, así que un `DELETE` responde 200 con `{ mensaje }`.
- Login no crea nada en la BD (solo una cookie): es **200**, no 201.

---

## 4. Códigos de error

| Código                        | Significa                                            | Cuándo en ReservaYa                                                                       | Respuesta                                                   |
| ----------------------------- | ---------------------------------------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| **400** Bad Request           | los datos que mandó el cliente están mal             | validación de express-validator, JSON mal formado, token de email no válido, fecha pasada | `{ errores }` si es validación por campo; `{ error }` si no |
| **401** Unauthorized          | **no sé quién eres**                                 | no hay cookie, el JWT caducó o es falso, email/contraseña incorrectos                     | `{ "error": "No autenticado" }`                             |
| **403** Forbidden             | **sé quién eres, pero no puedes**                    | rol cliente en ruta de admin, la sede es de otro admin, cuenta sin confirmar              | `{ "error": "No tienes permiso para esta acción" }`         |
| **404** Not Found             | lo que pides no existe                               | ruta inexistente, `/api/sedes/:id` con un id que no está                                  | `{ "error": "Sede no encontrada" }`                         |
| **409** Conflict              | los datos son válidos, pero chocan con lo que ya hay | email duplicado, turno ya reservado, reserva ya cancelada                                 | `{ "error": "Ese horario ya está reservado" }`              |
| **413** Payload Too Large     | body demasiado grande                                | lo pone `express.json()` solo                                                             | `{ error }` (lo arma `manejarErrores`)                      |
| **500** Internal Server Error | **fallo nuestro**, no del cliente                    | BD caída, bug, excepción no prevista                                                      | `{ "error": "Error interno del servidor" }`                 |

### ¿Qué código uso? (en este orden)

1. ¿El body o la query tienen datos mal formados o fuera de las reglas? → **400**
2. ¿La ruta necesita sesión y no hay una válida? → **401**
3. ¿Hay sesión, pero no tiene el rol o no es el dueño? → **403**
4. ¿El recurso que pide (por id) no existe? → **404**
5. ¿Todo es válido, pero choca con el estado actual de la BD? → **409**
6. ¿Algo que no esperabas falló? → déjalo llegar a `manejarErrores` → **500**

### Confusiones típicas

| Duda                             | Respuesta                                                                                                                                   |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| ¿401 o 403?                      | 401 = no hay sesión (o no vale). 403 = hay sesión, pero no tiene permiso.                                                                   |
| ¿400 o 409?                      | 400 = el dato está mal en sí mismo (email sin @). 409 = el dato está bien, pero ya existe u ocupa algo (email ya registrado, hora ocupada). |
| ¿403 o 404 para la sede de otro? | En ReservaYa: id que **no existe** → 404; existe pero **es de otro** → 403.                                                                 |
| ¿Y 422?                          | No lo usamos: toda validación es **400**.                                                                                                   |
| ¿Un 500 con un mensaje útil?     | Nunca. Si el cliente puede corregirlo, no es 500: dale un 4xx.                                                                              |
| ¿Login con email que no existe?  | **401** con el mismo mensaje que la contraseña mala (`"Email o contraseña incorrectos"`), para no revelar qué emails están registrados.     |

---

## 5. Cómo responder un error en el código

**Errores previstos (4xx):** responde y corta con `return`, para que el código de abajo no se ejecute.

```js
const existe = await Usuario.findOne({ where: { email } });
if (existe) {
  return res.status(409).json({ error: "Ese email ya está registrado" });
}
```

**Errores imprevistos (5xx):** no los atrapes con `try/catch` solo para responder 500. Express 5 envía a `manejarErrores` cualquier error de una función `async`, y ese manejador:

- escribe el error completo en la consola (`console.error`);
- responde `{ "error": "Error interno del servidor" }` **sin stack trace** ni detalles.

Usa `try/catch` solo cuando quieras **convertir** un error concreto en un 4xx, y relanza todos los demás:

```js
try {
  await Usuario.create(datos);
} catch (err) {
  if (err.name === "SequelizeUniqueConstraintError") {
    return res.status(409).json({ error: "Ese email ya está registrado" });
  }
  throw err; // cualquier otro error → manejarErrores → 500
}
```

---

## 6. Reglas de seguridad

- **Nunca** devolver `password` ni `token` de un usuario. Usa el scope `ocultarDatos` o elige los `attributes`.
- **Nunca** pasar `req.body` entero a `create` o `update`: coge solo los campos permitidos (así un `"rol": "admin"` en el body no tiene efecto).
- Cada campo de texto se valida con `.isString()` primero: un número o un array en el body debe dar **400**, nunca 500.
- El stack trace y los mensajes internos (SQL, rutas de archivos) **solo van a la consola**, nunca al cliente, tampoco en desarrollo.
- Mensajes que no revelen datos: el login falla igual con email o contraseña incorrectos, y `olvide-password` responde lo mismo exista o no el email.
- La sesión va en la cookie `token` (httpOnly, sameSite `strict`); el JWT nunca va en el body.

---

## 7. Antes de pasar una tarea a "En revisión"

- [ ] Probé el caso que funciona **y** cada caso de error de la tabla de la historia, en Thunder Client.
- [ ] Cada respuesta es una de las tres formas: dato/`mensaje`, `{ error }` o `{ errores }` (solo 400).
- [ ] El código HTTP es el de la tabla de la historia.
- [ ] Mandar tipos raros (número, array, objeto, body vacío) da 400, no 500.
- [ ] Ninguna respuesta trae `password`, `token` ni `stack`.
- [ ] La petición quedó guardada en la colección **ReservaYa** de Thunder Client.
