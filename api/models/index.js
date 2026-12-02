import Cancha from "./Cancha.js";
import Reserva from "./Reserva.js";
import Sede from "./Sede.js";
import Usuario from "./Usuario.js";

Usuario.hasMany(Sede, { foreignKey: { name: "usuarioId", allowNull: false }, onDelete: "CASCADE" });

Sede.belongsTo(Usuario, { foreignKey: { name: "usuarioId", allowNull: false } });

Sede.hasMany(Cancha, { foreignKey: { name: "sedeId", allowNull: false }, onDelete: "CASCADE" });

Cancha.belongsTo(Sede, {
  foreignKey: {
    name: "sedeId",
    allowNull: false,
  },
});

Cancha.hasMany(Reserva, { foreignKey: { name: "canchaId", allowNull: false }, onDelete: "CASCADE" });

Reserva.belongsTo(Cancha, {
  foreignKey: {
    name: "canchaId",
    allowNull: false,
  },
});

Usuario.hasMany(Reserva, { foreignKey: { name: "usuarioId", allowNull: false }, onDelete: "CASCADE" });

Reserva.belongsTo(Usuario, {
  foreignKey: {
    name: "usuarioId",
    allowNull: false,
  },
});

export { Usuario, Sede, Cancha, Reserva };
