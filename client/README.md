# ReservaYa · front

App web de ReservaYa: React 19 + Vite, React Router, [HeroUI v3](https://heroui.com) sobre Tailwind CSS 4. Consume la API de [`../api`](../api/README.md).

## Arrancar

Requisitos: Node.js 22+ y la API corriendo en el **puerto 3000**.

```bash
npm install
npm run dev        # http://localhost:5173
```

| Script            | Qué hace                                      |
| ----------------- | --------------------------------------------- |
| `npm run dev`     | servidor de desarrollo con recarga al guardar |
| `npm run build`   | compila la versión de producción en `dist/`   |
| `npm run preview` | sirve `dist/` para probar el build            |
| `npm run format`  | formatea con Prettier                         |

### Cómo habla con la API

- Vite reenvía `/api` y `/uploads` a `http://localhost:3000` (proxy en `vite.config.js`). El navegador cree que todo es el mismo origen, así que la cookie `token` funciona y **no hace falta CORS**.
- Para apuntar a otra API, por ejemplo una simulada en otro puerto, arranca con la variable `API_URL`:

  ```bash
  API_URL=http://localhost:3999 npx vite --port 5175
  ```

  En PowerShell: `$env:API_URL="http://localhost:3999"; npx vite --port 5175`.

- El pie de página indica si la API responde: verde si `GET /api/salud` devuelve JSON, naranja si no está levantada.
- Los enlaces de los emails abren el front, así que en la API hace falta `FRONTEND_URL=http://localhost:5173`.

## Pantallas

| Ruta                                                   | Acceso                          | Endpoints que usa                                                                                                                                             |
| ------------------------------------------------------ | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                                                    | pública                         | ninguno (buscador → `/sedes`)                                                                                                                                 |
| `/sedes`                                               | pública                         | `GET /api/sedes?ciudad&deporte&q&pagina&limite`                                                                                                               |
| `/sedes/:id` (y `?cancha=12` abre el modal de reserva) | pública; reservar, solo cliente | `GET /api/sedes/:id`, `GET /api/canchas/:id/disponibilidad?fecha`, `POST /api/reservas`                                                                       |
| `/registro`                                            | pública                         | `POST /api/auth/registro`                                                                                                                                     |
| `/confirmar/:token` (enlace del email)                 | pública                         | `POST /api/auth/confirmar/:token`                                                                                                                             |
| `/login`                                               | pública                         | `POST /api/auth/login`                                                                                                                                        |
| `/olvide-password`                                     | pública                         | `POST /api/auth/olvide-password`                                                                                                                              |
| `/reset-password/:token` (enlace del email)            | pública                         | `GET` y `POST /api/auth/reset-password/:token`                                                                                                                |
| `/perfil`                                              | con sesión                      | `GET /api/auth/perfil`, `POST /api/auth/logout`                                                                                                               |
| `/admin` («Mis sedes»)                                 | solo admin                      | `GET /api/admin/sedes`; `POST`, `PUT` y `DELETE` de sedes; `POST /api/sedes/:id/imagen`; `POST /api/sedes/:sedeId/canchas`; `PUT` y `DELETE /api/canchas/:id` |
| `/admin/reservas`                                      | solo admin                      | `GET /api/admin/reservas?fecha&sedeId`, `GET /api/admin/sedes`                                                                                                |
| `/mis-reservas` (enlace del email de la reserva)       | solo cliente                    | `GET /api/reservas/mias?tipo`, `PATCH /api/reservas/:id/cancelar`                                                                                             |

Si una ruta de la API todavía no existe, la pantalla muestra el error que devuelve la API (por ejemplo, «Ruta no encontrada»). Las pantallas de cada sprint están listas antes que su API, y cada una empieza a funcionar cuando la API implementa su ruta.

## Cómo muestra los errores

- El front **no valida** los campos (salvo «repetir contraseña»): así se ven en pantalla los errores de la API, cada uno bajo su campo.
- `api.js` entiende las tres formas del contrato: el dato o `{ mensaje }`, `{ error }` y `{ errores: [{ campo, mensaje }] }` (solo 400).
- Si la API responde algo fuera del contrato (HTML en vez de JSON, un error sin `error` ni `errores`…), el aviso lo indica con la etiqueta **«Para el backend»** y deja una pista en la consola del navegador.

## Estructura

```
src/
  main.jsx        arranque: React Router, sesión, tema y enlaces de HeroUI
  App.jsx         rutas
  api.js          cliente fetch (JSON y FormData, cancelación con AbortController)
  auth.jsx        sesión: pregunta a /api/auth/perfil quién está conectado
  tema.jsx        tema claro / oscuro (sigue al sistema o se fija a mano)
  sedes.js        utilidades de sedes: deportes, precios en COP, horas
  components/     Layout, RutaProtegida, EstadoApi, Buscador, FormulariosSede, ui (Campo, Aviso, Boton…)
  pages/          una página por pantalla
```
