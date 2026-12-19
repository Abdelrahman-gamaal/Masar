import pkg from 'sequelize';
import sequelize from '../connection.js';
const { DataTypes } = pkg;

const Milestone = sequelize.define('Milestone', {
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  mainRoadId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
  sideRoadId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
  name: { type: DataTypes.STRING(150), allowNull: false },
  description: { type: DataTypes.TEXT, allowNull: true },
  notes: { type: DataTypes.TEXT, allowNull: true },
  status: {
    type: DataTypes.ENUM('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'ON_HOLD'),
    allowNull: false,
    defaultValue: 'NOT_STARTED'
  },
  isRoot: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  position: { type: DataTypes.INTEGER, allowNull: false },
  x: { type: DataTypes.DOUBLE, allowNull: false },
  y: { type: DataTypes.DOUBLE, allowNull: false }
  // root_guard is a generated database-only column. It is intentionally not writable.
}, { tableName: 'milestones', underscored: true, timestamps: true });

export default Milestone;
