import db from "./config/db.js";
import app from "./app.js";

// Arranque del servidor: conectar a MySQL, sincronizar los modelos y escuchar en el puerto.
// La configuración de Express (rutas, middlewares, errores) está en app.js.

try {
  await db.authenticate();
  await db.sync(); //Sincronizar los modelos de la base de datos
  console.log("✅ Conectado a MySQL");
} catch (error) {
  console.error("❌ No se pudo conectar a MySQL:", error.message);
  process.exit(1);
}

//Definir un puerto y arrancar el servidor
const PORT = Number(process.env.PORT) || 3000; // usa 3000 si PORT no está en el .env

app.listen(PORT, (error) => {
  if (error) {
    // ¿falló el arranque?
    if (error.code === "EADDRINUSE") {
      // código de Node para "puerto ocupado"
      console.error(`❌ El puerto ${PORT} ya está en uso...`);
    } else {
      console.error("❌ No se pudo iniciar el servidor:", error.message);
    }
    process.exit(1); // se cierra con error, igual que con MySQL
  }

  console.log(`✅ Servidor corriendo en http://localhost:${PORT}`); // solo si arrancó bien
});
