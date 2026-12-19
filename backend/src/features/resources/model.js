import pkg from 'sequelize';
import sequelize from '../../database/connection.js';
const { DataTypes } = pkg;

const Resource = sequelize.define('Resource', {
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  milestoneId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  title: { type: DataTypes.STRING(255), allowNull: false },
  url: { type: DataTypes.STRING(2048), allowNull: false },
  position: { type: DataTypes.INTEGER, allowNull: false }
}, { tableName: 'milestone_resources', underscored: true, timestamps: false });

export default Resource;
