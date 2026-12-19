import pkg from 'sequelize';
import { id, timestamps, tableOptions } from '../migration-helpers.js';
const { DataTypes } = pkg;

export async function up({ context: qi }) {
  await qi.createTable('users', {
    id: id(),
    name: { type: DataTypes.STRING(100), allowNull: false },
    ...timestamps()
  }, tableOptions);
}
export async function down({ context: qi }) {
  await qi.dropTable('users');
}
