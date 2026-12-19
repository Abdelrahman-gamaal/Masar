import pkg from 'sequelize';
import sequelize from '../connection.js';
const { DataTypes } = pkg;

const Journey = sequelize.define('Journey', {
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  userId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  name: { type: DataTypes.STRING(150), allowNull: false },
  description: { type: DataTypes.TEXT, allowNull: true },
  icon: { type: DataTypes.STRING(64), allowNull: false, defaultValue: 'map' },
  color: { type: DataTypes.CHAR(7), allowNull: false, defaultValue: '#9299A3' }
}, { tableName: 'journeys', underscored: true, timestamps: true });

export default Journey;
