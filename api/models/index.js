import Sede from "./Sede.js";
import Usuario from "./Usuario.js";

Usuario.hasMany(Sede, { foreignKey: { name: "usuarioId", allowNull: false }, onDelete: "CASCADE" });

Sede.belongsTo(Usuario, { foreignKey: { name: "usuarioId", allowNull: false } });

export { Usuario, Sede };
