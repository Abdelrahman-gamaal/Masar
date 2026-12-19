import pkg from 'sequelize';
import { id, tableOptions, fk } from '../migration-helpers.js';
const { DataTypes } = pkg;

export async function up({ context: qi }) {
  await qi.createTable('milestone_resources', {
    id: id(),
    milestone_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    title: { type: DataTypes.STRING(255), allowNull: false },
    url: { type: DataTypes.STRING(2048), allowNull: false },
    position: { type: DataTypes.INTEGER, allowNull: false }
  }, tableOptions);
  await qi.addIndex('milestone_resources', ['milestone_id', 'position'], {
    name: 'uq_resource_position', unique: true
  });
  await fk(qi, 'milestone_resources', 'milestone_id', 'milestones', 'fk_resource_milestone', {
    onDelete: 'CASCADE'
  });
}
export async function down({ context: qi }) {
  await qi.dropTable('milestone_resources');
}
