import assert from 'node:assert/strict';
import pkg from 'sequelize';
import sequelize from './connection.js';
import { User } from './associations.js';
import logger from '../config/logger.js';

const { QueryTypes } = pkg;
const expected = {
  users: ['id', 'name', 'created_at', 'updated_at'],
  journeys: ['id', 'user_id', 'name', 'description', 'icon', 'color', 'created_at', 'updated_at'],
  main_roads: ['id', 'journey_id', 'name', 'created_at', 'updated_at'],
  side_roads: ['id', 'journey_id', 'origin_milestone_id', 'destination_milestone_id', 'requirement_type', 'created_at', 'updated_at'],
  milestones: ['id', 'main_road_id', 'side_road_id', 'name', 'description', 'notes', 'status', 'is_root', 'position', 'x', 'y', 'created_at', 'updated_at', 'root_guard'],
  milestone_resources: ['id', 'milestone_id', 'title', 'url', 'position']
};

const expectedUnique = {
  main_roads: ['uq_main_journey'],
  milestones: ['uq_main_position', 'uq_side_position', 'uq_root_guard'],
  milestone_resources: ['uq_resource_position']
};

const expectedFks = {
  fk_journeys_user: 'RESTRICT',
  fk_main_journey: 'RESTRICT',
  fk_side_journey: 'RESTRICT',
  fk_milestone_main: 'RESTRICT',
  fk_milestone_side: 'RESTRICT',
  fk_side_origin: 'RESTRICT',
  fk_side_destination: 'SET NULL',
  fk_resource_milestone: 'CASCADE'
};

// Read-only schema check after db:migrate and db:seed.
try {
  await sequelize.authenticate();
  const qi = sequelize.getQueryInterface();
  for (const [table, columns] of Object.entries(expected)) {
    const actual = await qi.describeTable(table);
    assert.deepEqual(Object.keys(actual).sort(), [...columns].sort(), table + ': columns differ');
    for (const name of expectedUnique[table] || []) {
      const indexes = await qi.showIndex(table);
      assert.ok(indexes.some(i => i.name === name && i.unique), table + ': unique index missing: ' + name);
    }
  }

  const constraints = await sequelize.query(
    'SELECT CONSTRAINT_NAME AS name, DELETE_RULE AS deleteRule FROM information_schema.REFERENTIAL_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = DATABASE()',
    { type: QueryTypes.SELECT }
  );
  for (const [name, rule] of Object.entries(expectedFks)) {
    const c = constraints.find(x => x.name === name);
    assert.ok(c, 'Missing foreign key ' + name);
    assert.equal(c.deleteRule === 'NO ACTION' ? 'RESTRICT' : c.deleteRule, rule, name);
  }

  const checks = await sequelize.query(
    "SELECT CONSTRAINT_NAME AS name, ENFORCED AS enforced FROM information_schema.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'milestones' AND CONSTRAINT_TYPE = 'CHECK'",
    { type: QueryTypes.SELECT }
  );
  for (const name of ['ck_milestone_owner', 'ck_milestone_root']) {
    assert.ok(checks.some(c => c.name === name && c.enforced === 'YES'), 'Missing or unenforced CHECK ' + name);
  }

  const root = await sequelize.query(
    "SELECT EXTRA AS extra, GENERATION_EXPRESSION AS expression FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'milestones' AND COLUMN_NAME = 'root_guard'",
    { type: QueryTypes.SELECT }
  );
  assert.equal(root.length, 1);
  assert.match(root[0].extra, /STORED GENERATED/i);
  assert.ok(root[0].expression);
  assert.ok(await User.findByPk(1), 'Default user not seeded');
  logger.info('Six domain tables, constraints and default user verified');
} catch (err) {
  // Schema diagnostics only: no data or credentials.
  logger.error({ errorType: err.name, check: err.name === 'AssertionError' ? err.message : undefined }, 'Schema verification failed');
  process.exitCode = 1;
} finally {
  await sequelize.close().catch(() => { process.exitCode = 1; });
}
