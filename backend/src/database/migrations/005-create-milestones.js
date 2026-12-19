import pkg from 'sequelize';
import { id, timestamps, tableOptions, fk } from '../migration-helpers.js';
const { DataTypes } = pkg;

export async function up({ context: qi }) {
  await qi.createTable('milestones', {
    id: id(),
    main_road_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    side_road_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    name: { type: DataTypes.STRING(150), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    notes: { type: DataTypes.TEXT, allowNull: true },
    status: {
      type: DataTypes.ENUM('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'ON_HOLD'),
      allowNull: false,
      defaultValue: 'NOT_STARTED'
    },
    is_root: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    position: { type: DataTypes.INTEGER, allowNull: false },
    x: { type: DataTypes.DOUBLE, allowNull: false },
    y: { type: DataTypes.DOUBLE, allowNull: false },
    ...timestamps()
  }, tableOptions);
  await qi.addIndex('milestones', ['main_road_id', 'position'], { name: 'uq_main_position', unique: true });
  await qi.addIndex('milestones', ['side_road_id', 'position'], { name: 'uq_side_position', unique: true });

  // Only MySQL-specific generated-column and CHECK expressions use raw DDL.
  // They enforce exclusivity of road ownership and at most one root per side road.
  await qi.sequelize.query(`
    ALTER TABLE milestones
      ADD COLUMN root_guard INT UNSIGNED GENERATED ALWAYS AS
        (CASE WHEN is_root = TRUE THEN side_road_id ELSE NULL END) STORED,
      ADD UNIQUE KEY uq_root_guard (root_guard),
      ADD CONSTRAINT ck_milestone_owner CHECK
        ((main_road_id IS NOT NULL AND side_road_id IS NULL)
         OR (main_road_id IS NULL AND side_road_id IS NOT NULL)),
      ADD CONSTRAINT ck_milestone_root CHECK
        (is_root IN (0,1) AND (is_root = FALSE OR side_road_id IS NOT NULL))
  `);
  // No explicit referential actions on these CHECK columns.
  await fk(qi, 'milestones', 'main_road_id', 'main_roads', 'fk_milestone_main');
  await fk(qi, 'milestones', 'side_road_id', 'side_roads', 'fk_milestone_side');
}
export async function down({ context: qi }) {
  await qi.dropTable('milestones');
}
