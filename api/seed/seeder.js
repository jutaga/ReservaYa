import db from "../config/db.js";
import { Cancha, Sede, Usuario } from "../models/index.js";
import sedes from "./sedes.js";
import usuarios from "./usuarios.js";

const filtroSeeder = { email: usuarios.map((u) => u.email) };

const importarDatos = async () => {
  try {
    await db.authenticate();
    await db.sync();

    await Usuario.destroy({ where: filtroSeeder });

    await Usuario.bulkCreate(usuarios, { individualHooks: true });
    
    for (const { emailAdmin, ...sede } of sedes) {
      const admin = await Usuario.findOne({ where: { email: emailAdmin } });
      await Sede.create({ ...sede, usuarioId: admin.id }, { include: [Cancha] });
    }

    console.log("Datos importados correctamente");
    process.exit(0);
  } catch (error) {
    console.error("Error al importar los datos", error);
    process.exit(1);
  }
};

const eliminarDatos = async () => {
  try {
    await Usuario.destroy({ where: filtroSeeder });
    console.log("Datos eliminados correctamente");
    process.exit(0);
  } catch (error) {
    console.error("Error al eliminar los datos", error);
    process.exit(1);
  }
};

if (process.argv[2] === "-i") {
  importarDatos();
}

if (process.argv[2] === "-e") {
  eliminarDatos();
}
