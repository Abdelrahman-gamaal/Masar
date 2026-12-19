import pkg from 'sequelize';
import sequelize from '../connection.js';
const { DataTypes } = pkg;

const SideRoad = sequelize.define('SideRoad', {
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  journeyId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  originMilestoneId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  destinationMilestoneId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
  requirementType: { type: DataTypes.ENUM('REQUIRED', 'OPTIONAL'), allowNull: false }
}, { tableName: 'side_roads', underscored: true, timestamps: true });

export default SideRoad;
