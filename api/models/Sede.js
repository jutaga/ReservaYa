import { DataTypes } from "sequelize";
import db from "../config/db.js";

const Sede = db.define("sedes", {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  nombre: {
    type: DataTypes.STRING(80),
    allowNull: false,
  },
  direccion: {
    type: DataTypes.STRING(120),
    allowNull: false,
  },
  ciudad: {
    type: DataTypes.STRING(60),
    allowNull: false,
  },
  telefono: {
    type: DataTypes.STRING(15),
    allowNull: true,
  },
  horaApertura: {
    type: DataTypes.TIME,
    allowNull: false,
  },
  horaCierre: {
    type: DataTypes.TIME,
    allowNull: false,
  },
  imagen: {
    type: DataTypes.STRING,
    allowNull: true,
  },
});

export default Sede;
