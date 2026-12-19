import { fk } from '../migration-helpers.js';

export async function up({ context: qi }) {
  await fk(qi, 'side_roads', 'origin_milestone_id', 'milestones', 'fk_side_origin');
  await fk(qi, 'side_roads', 'destination_milestone_id', 'milestones', 'fk_side_destination', {
    onDelete: 'SET NULL'
  });
}
export async function down({ context: qi }) {
  await qi.removeConstraint('side_roads', 'fk_side_destination');
  await qi.removeConstraint('side_roads', 'fk_side_origin');
}
