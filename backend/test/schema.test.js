import { test } from 'node:test';
import assert from 'node:assert/strict';

// Models can be defined and inspected with no connection to MySQL.
Object.assign(process.env, {
  NODE_ENV: 'test', LOG_LEVEL: 'silent',
  DB_NAME: 'progress_unused', DB_USER: 'unused', DB_PASSWORD: 'unused'
});
const { User, Journey, MainRoad, SideRoad, Milestone, Resource } = await import('../src/database/associations.js');
const migrations = await Promise.all([
  '001-create-users', '002-create-journeys', '003-create-main-roads',
  '004-create-side-roads', '005-create-milestones', '006-link-side-road-milestones',
  '007-create-milestone-resources'
].map(name => import('../src/database/migrations/' + name + '.js')));

test('six Sequelize model mappings follow the physical schema', () => {
  assert.deepEqual([User, Journey, MainRoad, SideRoad, Milestone, Resource].map(m => m.getTableName()), [
    'users', 'journeys', 'main_roads', 'side_roads', 'milestones', 'milestone_resources'
  ]);
  assert.equal(Journey.rawAttributes.userId.field, 'user_id');
  assert.equal(Milestone.rawAttributes.sideRoadId.field, 'side_road_id');
  assert.equal(Milestone.rawAttributes.isRoot.field, 'is_root');
  assert.equal(SideRoad.rawAttributes.destinationMilestoneId.allowNull, true);
  assert.equal(Resource.rawAttributes.createdAt, undefined);
  assert.equal(Milestone.rawAttributes.rootGuard, undefined);
});

test('origin and destination use independent association aliases', () => {
  assert.equal(SideRoad.associations.origin.foreignKey, 'originMilestoneId');
  assert.equal(SideRoad.associations.destination.foreignKey, 'destinationMilestoneId');
  assert.equal(Journey.associations.mainRoad.target, MainRoad);
  assert.equal(Milestone.associations.resources.target, Resource);
});

test('migration operations create tables before circular constraints', async () => {
  const created = new Set(), fks = new Set(), calls = [];
  const qi = {
    async createTable(name) { created.add(name); calls.push('create:' + name); },
    async addIndex(table) { assert.ok(created.has(table)); },
    async addConstraint(table, options) {
      assert.ok(created.has(table));
      assert.ok(created.has(options.references.table));
      fks.add(options.name);
    },
    async removeConstraint(table, name) { fks.delete(name); },
    async dropTable(table) {
      if (table === 'milestones') assert.ok(!fks.has('fk_side_origin') && !fks.has('fk_side_destination'));
      created.delete(table);
    },
    sequelize: { async query(sql) { assert.ok(created.has('milestones')); assert.match(sql, /root_guard/); } }
  };
  for (let migration of migrations) await migration.up({ context: qi });
  assert.equal(created.size, 6);
  assert.equal(fks.size, 8);
  assert.ok(calls.indexOf('create:side_roads') < calls.indexOf('create:milestones'));
  for (let migration of [...migrations].reverse()) await migration.down({ context: qi });
  assert.equal(created.size, 0);
});
