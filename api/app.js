import path from "path";
import cookieParser from "cookie-parser";
import express from "express";
import router from "./routes/routes.js";
import authRoutes from "./routes/authRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import sedeRoutes from "./routes/sedeRoutes.js";
import canchaRoutes from "./routes/canchaRoutes.js";
import reservaRoutes from "./routes/reservaRoutes.js";
import { noEncontrado, manejarErrores } from "./middleware/errores.js";

// La app de Express, sin arrancar el servidor ni conectar a la BD.
// index.js la arranca; los tests (test/*.test.js) la usan directamente con supertest.
const app = express();

//habilitar Cookie Parser
app.use(cookieParser());
app.use(express.json());

//Routing
app.use("/api/", router);

app.use("/api/auth/", authRoutes);

app.use("/api/admin", adminRoutes);

app.use("/api/sedes", sedeRoutes);

app.use("/api/canchas", canchaRoutes);

app.use("/api/reservas", reservaRoutes);

app.use("/uploads", express.static(path.join(import.meta.dirname, "uploads")));

// Manejo de errores: SIEMPRE después de todas las rutas
app.use(noEncontrado); // 404 si ninguna ruta respondió
app.use(manejarErrores); // 500 si alguna ruta lanzó un error

export default app;
