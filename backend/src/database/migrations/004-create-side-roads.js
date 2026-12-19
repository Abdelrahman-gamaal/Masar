import pkg from 'sequelize';
import { id, timestamps, tableOptions, fk } from '../migration-helpers.js';
const { DataTypes } = pkg;

export async function up({ context: qi }) {
  await qi.createTable('side_roads', {
    id: id(),
    journey_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    origin_milestone_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    destination_milestone_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    requirement_type: { type: DataTypes.ENUM('REQUIRED', 'OPTIONAL'), allowNull: false },
    ...timestamps()
  }, tableOptions);
  await qi.addIndex('side_roads', ['journey_id'], { name: 'idx_side_journey' });
  await qi.addIndex('side_roads', ['origin_milestone_id'], { name: 'idx_side_origin' });
  await qi.addIndex('side_roads', ['destination_milestone_id'], { name: 'idx_side_destination' });
  await fk(qi, 'side_roads', 'journey_id', 'journeys', 'fk_side_journey');
  // Origin and destination FK constraints are created in migration 006.
}
export async function down({ context: qi }) {
  await qi.dropTable('side_roads');
}
