# ReservaYa

Plataforma para **reservar canchas deportivas por horas**.

- Cada **sede** (un club, un polideportivo) tiene varias **canchas**.
- Los clientes buscan sedes por ciudad y deporte, ven qué horas están libres y **reservan un turno**.
- El admin de cada sede gestiona sus sedes, sus canchas y las reservas que recibe.

Es un proyecto de práctica para aprender a construir una API REST completa con Node.js.

| Parte    | Carpeta                       | Tecnologías                                             | Puerto |
| -------- | ----------------------------- | ------------------------------------------------------- | ------ |
| API REST | [`api/`](api/README.md)       | Node.js, Express 5, Sequelize, MySQL, JWT, Nodemailer   | 3000   |
| Front    | [`client/`](client/README.md) | React 19, Vite, React Router, HeroUI v3, Tailwind CSS 4 | 5173   |

La API **solo responde JSON**. El front la consume a través del proxy de Vite, así que el navegador ve un único origen: la cookie de sesión funciona sin configurar CORS.

## Requisitos

- **Node.js 22** (LTS) o superior.
- **MySQL 8** en local, con una base de datos vacía para el proyecto.
- Una cuenta gratuita de **[Mailtrap](https://mailtrap.io)** (Email Testing). Recoge los emails de confirmación y de recuperar contraseña sin enviarlos de verdad.

## Puesta en marcha

Hacen falta **dos terminales**, una para la API y otra para el front.

**1. API**

```bash
cd api
npm install
cp .env.example .env    # rellena los valores: MySQL, Mailtrap y JWT_SECRET
npm run db:importar     # crea las tablas y los usuarios de prueba
npm run dev             # http://localhost:3000
```

**2. Front**

```bash
cd client
npm install
npm run dev             # http://localhost:5173
```

Abre <http://localhost:5173>. El pie de página indica si el front llega a la API.

### Usuarios de prueba

`npm run db:importar` crea estas cuentas, ya confirmadas:

| Email                  | Contraseña    | Rol     |
| ---------------------- | ------------- | ------- |
| `admin@reservaya.test` | `password123` | admin   |
| `ana@reservaya.test`   | `password123` | cliente |
| `luis@reservaya.test`  | `password123` | cliente |

Solo sirven para desarrollo en local.

## Estructura

```
ReservaYa/
├── api/       API REST (Express + Sequelize)
├── client/    front (React + Vite)
├── .editorconfig, .prettierrc.json   mismo formato en todo el repo
└── .vscode/   extensiones recomendadas (Prettier, EditorConfig, ESLint)
```

## Hoja de ruta

| Sprint                       | Contenido                                                                                                                     | Estado    |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | --------- |
| 1 · API base y autenticación | registro con confirmación por email, login/logout con JWT en cookie, perfil, recuperar contraseña, rutas por rol              | ✅        |
| 2 · Sedes y canchas          | CRUD de sedes ✅, CRUD de canchas, foto de la sede, catálogo con filtros y paginación, ficha de la sede                       | en curso  |
| 3 · Reservas                 | horarios libres de una cancha, reservar sin solapamientos, email de confirmación, mis reservas y cancelar, reservas del admin | pendiente |

El contrato de cada endpoint, con sus métodos, rutas y códigos, está en el [README de la API](api/README.md#endpoints).

## Forma de trabajo

- **Ramas:** una por historia, creada desde `main`, con el id de la tarea (`RY-xx`):
  - `api/RY-41-crud-sedes` para la API;
  - `client/RY-41-pantallas-sedes` para el front;
  - `docs/...` para la documentación.
- **Integración:** cada rama entra en `main` con un pull request y _Squash and merge_ cuando su historia está aprobada.
- **Formato:** Prettier y EditorConfig, iguales en todo el repo. ESLint en la API. Antes de cada commit:

  ```bash
  npm run format
  npm run lint      # en api/
  ```

- **Secretos:** el `.env` nunca se sube. `api/.env.example` solo lista los nombres de las variables.
