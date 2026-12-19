import pkg from 'sequelize';
import { id, timestamps, tableOptions, fk } from '../migration-helpers.js';
const { DataTypes } = pkg;

export async function up({ context: qi }) {
  await qi.createTable('main_roads', {
    id: id(),
    journey_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    name: { type: DataTypes.STRING(150), allowNull: false },
    ...timestamps()
  }, tableOptions);
  await qi.addIndex('main_roads', ['journey_id'], { name: 'uq_main_journey', unique: true });
  await fk(qi, 'main_roads', 'journey_id', 'journeys', 'fk_main_journey');
}
export async function down({ context: qi }) {
  await qi.dropTable('main_roads');
}
