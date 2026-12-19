import pkg from 'sequelize';
import sequelize from '../connection.js';
const { DataTypes } = pkg;

const MainRoad = sequelize.define('MainRoad', {
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  journeyId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, unique: true },
  name: { type: DataTypes.STRING(150), allowNull: false }
}, { tableName: 'main_roads', underscored: true, timestamps: true });

export default MainRoad;
