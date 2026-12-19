import pkg from 'sequelize';
import { id, timestamps, tableOptions, fk } from '../migration-helpers.js';
const { DataTypes } = pkg;

export async function up({ context: qi }) {
  await qi.createTable('journeys', {
    id: id(),
    user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    name: { type: DataTypes.STRING(150), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    icon: { type: DataTypes.STRING(64), allowNull: false, defaultValue: 'map' },
    color: { type: DataTypes.CHAR(7), allowNull: false, defaultValue: '#9299A3' },
    ...timestamps()
  }, tableOptions);
  await qi.addIndex('journeys', ['user_id'], { name: 'idx_journeys_user' });
  await fk(qi, 'journeys', 'user_id', 'users', 'fk_journeys_user');
}
export async function down({ context: qi }) {
  await qi.dropTable('journeys');
}
