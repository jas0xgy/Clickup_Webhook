const { test } = require('node:test');
const assert = require('node:assert/strict');
const { SprintRouting, buildCatalog } = require('../src/services/sprintRouting');
const { SprintTasks } = require('../src/services/sprintTasks');
const { ClickUpClient } = require('../src/services/clickupClient');

const now = 250;
const lists = [
  { id: 'old', name: 'Sprint 1', start_date: 100, due_date: 199 },
  { id: 'current', name: 'Sprint 2', start_date: 200, due_date: 299 },
  { id: 'next', name: 'Sprint 3', start_date: 300, due_date: 399 }
];
const statuses = ['sprint 0', 'in testing', 'ready to deploy'].map(status => ({ status }));

function fixture({ type = 'custom', backlogStatus = 'sprint 0', item = true } = {}) {
  const writes = [];
  const source = {
    id: 'backlog-task', status: { status: backlogStatus },
    custom_fields: [{ id: 'assigned', name: 'Assigned Sprint', type: 'short_text', value: 'Sprint 1' }]
  };
  const client = {
    getCustomField: ClickUpClient.prototype.getCustomField,
    updateTask: async (...args) => writes.push(['update', ...args]),
    setCustomFieldValue: async (...args) => writes.push(['field', ...args]),
    getTask: async () => ({
      id: 'sprint-task', list: { id: 'old' }, status: { status: 'in development', type },
      description: 'Backlog task: https://app.clickup.com/t/backlog-task'
    })
  };
  const router = new SprintRouting(client, {}, () => now);
  router.sprintTasks = {
    findItem: async () => item ? {
      id: 'sprint-task', list: { id: 'old' }, status: { status: 'in development', type }
    } : null,
    prepare: async (task, sprint) => ({ action: 'sync', changed: true, listId: sprint.id }),
    apply: async plan => writes.push(['move', plan.listId])
  };
  return { router, source, writes, catalog: buildCatalog(lists, [], statuses) };
}

test('unfinished work rolls into the current sprint without changing testing status', async () => {
  const { router, source, writes, catalog } = fixture({ backlogStatus: 'in testing' });
  const preview = await router.rolloverTask(source, catalog, true);
  assert.equal(preview.rollover, 'unfinished');
  assert.equal(preview.assignedSprint, 'Sprint 2');
  assert.equal(preview.targetStatus, 'in testing');
  assert.deepEqual(writes, []);
  await router.rolloverTask(source, catalog, false);
  assert.deepEqual(writes, [
    ['update', 'backlog-task', { start_date: 200, start_date_time: true, due_date: 299, due_date_time: true }],
    ['field', 'backlog-task', 'assigned', 'Sprint 2'],
    ['move', 'current']
  ]);
});

test('completed work stays in its ended sprint and enters testing unless protected', async () => {
  for (const [backlogStatus, expected] of [['sprint 0', 'in testing'], ['ready to deploy', 'ready to deploy']]) {
    const { router, source, writes, catalog } = fixture({ type: 'done', backlogStatus });
    const result = await router.rolloverTask(source, catalog, false);
    assert.equal(result.rollover, 'completed');
    assert.equal(result.targetStatus, expected);
    assert.deepEqual(writes, backlogStatus === 'sprint 0' ?
      [['update', 'backlog-task', { status: 'in testing' }]] : []);
  }
});

test('missing, unknown, and conflicting sprint items fail rather than being moved', async () => {
  for (const options of [{ item: false }, { type: 'unexpected' }, { backlogStatus: 'ready to deploy' }]) {
    const { router, source, writes, catalog } = fixture(options);
    await assert.rejects(router.rolloverTask(source, catalog, false));
    assert.deepEqual(writes, []);
  }
});

test('a sprint item completed during preflight is not rolled forward', async () => {
  const { router, source, writes, catalog } = fixture();
  router.clickup.getTask = async () => ({
    id: 'sprint-task', list: { id: 'old' }, status: { status: 'ready to ship', type: 'done' }
  });
  await assert.rejects(router.rolloverTask(source, catalog, false), /changed during rollover/);
  assert.deepEqual(writes, []);
});

test('a sprint item that loses its ownership marker during preflight is not moved', async () => {
  const { router, source, writes, catalog } = fixture();
  router.clickup.getTask = async () => ({
    id: 'sprint-task', list: { id: 'old' }, status: { status: 'in development', type: 'custom' },
    description: 'Marker removed'
  });
  await assert.rejects(router.rolloverTask(source, catalog, false), /changed during rollover/);
  assert.deepEqual(writes, []);
});

test('unfinished unlinked items in ended sprints are reported', async () => {
  const { router, catalog } = fixture();
  router.clickup.getListTasks = async () => [
    { id: 'independent', list: { id: 'old' }, status: { type: 'custom' } },
    { id: 'done', list: { id: 'old' }, status: { type: 'done' } }
  ];
  router.clickup.getTask = async id => ({
    id, description: 'Independent task', status: { status: 'in development', type: 'custom' }
  });
  assert.deepEqual(await router.findUnlinkedEndedTasks(catalog), [
    { taskId: 'independent', sprint: 'Sprint 1', status: 'in development' }
  ]);
});

test('only preview reuses ended-list reads for subsequent inventory', async () => {
  for (const dryRun of [true, false]) {
    const { router, catalog } = fixture();
    const reads = [];
    router.clickup.getListTasks = async (id, { archived = false } = {}) => {
      reads.push(`${id}:${archived}`);
      return [];
    };
    await router.findUnlinkedEndedTasks(catalog, { dryRun });
    const manager = new SprintTasks(router.clickup, {});
    await manager.inventory(catalog);
    assert.equal(reads.filter(read => read === 'old:false').length, dryRun ? 1 : 2);
    assert.equal(reads.filter(read => read === 'old:true').length, 1);
  }
});

test('preview inventory still detects active and archived duplicate owners', async () => {
  const { router, catalog } = fixture();
  router.clickup.getListTasks = async (id, { archived = false } = {}) => id === 'old' ? [{
    id: archived ? 'archived-copy' : 'active-copy',
    list: { id }, archived, status: { type: 'done' },
    description: 'Backlog task: https://app.clickup.com/t/backlog-task'
  }] : [];
  await router.findUnlinkedEndedTasks(catalog, { dryRun: true });
  const manager = new SprintTasks(router.clickup, {});
  await assert.rejects(manager.findItem({ id: 'backlog-task', linked_tasks: [] }, catalog), /multiple managed sprint items/);
});
