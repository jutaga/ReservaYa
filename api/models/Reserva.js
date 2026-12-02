import { DataTypes } from "sequelize";
import db from "../config/db.js";

export const ESTADOS_RESERVA = ["confirmada", "cancelada"];

const Reserva = db.define(
  "reservas",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    fecha: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    horaInicio: {
      type: DataTypes.TIME,
      allowNull: false,
    },
    horaFin: {
      type: DataTypes.TIME,
      allowNull: false,
    },
    estado: {
      type: DataTypes.ENUM(...ESTADOS_RESERVA),
      defaultValue: "confirmada",
      allowNull: false,
    },
    total: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
    }
  },
  { indexes: [{ fields: ["canchaId", "fecha"] }] },
);

export default Reserva;
