import { DataTypes } from "sequelize";
import db from "../config/db.js";

export const DEPORTES = ["futbol5", "futbol7", "tenis", "padel", "baloncesto"];

const Cancha = db.define("canchas", {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  nombre: {
    type: DataTypes.STRING(40),
    allowNull: false,
  },
  deporte: {
    type: DataTypes.ENUM(...DEPORTES),
    allowNull: false,
  },
  superficie: {
    type: DataTypes.STRING(40),
    allowNull: true,
  },
  precioHora: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false,
  },
  activa: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
    allowNull: false,
  },
});

export default Cancha;
