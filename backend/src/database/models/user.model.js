import pkg from 'sequelize';
import sequelize from '../connection.js';
const { DataTypes } = pkg;

const User = sequelize.define('User', {
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  name: { type: DataTypes.STRING(100), allowNull: false }
}, { tableName: 'users', underscored: true, timestamps: true });

export default User;
