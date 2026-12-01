import Cancha from "./Cancha.js";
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

export { Usuario, Sede, Cancha };
