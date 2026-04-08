const test = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../src/app');
const { closeClient } = require('../src/db');

test('GET /health returns status ok', async () => {
  const app = createApp();
  const server = app.listen(0);
  const { port } = server.address();

  try {
    const response = await fetch(`http://127.0.0.1:${port}/health`);
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.status, 'ok');
  } finally {
    server.close();
    await closeClient();
  }
});

test('GET /api/database/status returns database connection info', async () => {
  const app = createApp();
  const server = app.listen(0);
  const { port } = server.address();

  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/database/status`);
    assert.equal(response.status, 200);

    const body = await response.json();
    assert.equal(typeof body.connected, 'boolean');
    assert.equal(body.driver, 'mongodb');
    assert.equal(typeof body.checkedAt, 'string');
  } finally {
    server.close();
    await closeClient();
  }
});

test('POST /api/projects creates a new project', async () => {
  const app = createApp();
  const server = app.listen(0);
  const { port } = server.address();

  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/projects`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Q4 DevOps Initiative', description: 'Containerize and orchestrate services' })
    });

    assert.equal(response.status, 201);
    const body = await response.json();
    assert.equal(body.name, 'Q4 DevOps Initiative');
    assert.equal(typeof body.id, 'number');
    assert.ok(body.id >= 1);
  } finally {
    server.close();
    await closeClient();
  }
});

test('POST /api/tasks creates a task within a project', async () => {
  const app = createApp();
  const server = app.listen(0);
  const { port } = server.address();

  try {
    const projectRes = await fetch(`http://127.0.0.1:${port}/api/projects`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'DevOps Project' })
    });
    const project = await projectRes.json();

    const taskRes = await fetch(`http://127.0.0.1:${port}/api/tasks`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        projectId: project.id,
        title: 'Setup Docker images',
        priority: 'high'
      })
    });

    assert.equal(taskRes.status, 201);
    const task = await taskRes.json();
    assert.equal(task.title, 'Setup Docker images');
    assert.equal(task.priority, 'high');
    assert.equal(task.status, 'todo');
  } finally {
    server.close();
    await closeClient();
  }
});

test('PATCH /api/tasks/:id updates task status', async () => {
  const app = createApp();
  const server = app.listen(0);
  const { port } = server.address();

  try {
    const projectRes = await fetch(`http://127.0.0.1:${port}/api/projects`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'DevOps' })
    });
    const project = await projectRes.json();

    const taskRes = await fetch(`http://127.0.0.1:${port}/api/tasks`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        projectId: project.id,
        title: 'Deploy to production'
      })
    });
    const task = await taskRes.json();

    const updateRes = await fetch(`http://127.0.0.1:${port}/api/tasks/${task.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ status: 'completed' })
    });

    assert.equal(updateRes.status, 200);
    const updated = await updateRes.json();
    assert.equal(updated.status, 'completed');
  } finally {
    server.close();
    await closeClient();
  }
});

test('GET /api/stats returns accurate statistics', async () => {
  const app = createApp();
  const server = app.listen(0);
  const { port } = server.address();

  try {
    const statsRes = await fetch(`http://127.0.0.1:${port}/api/stats`);
    const stats = await statsRes.json();

    assert.equal(typeof stats.totalProjects, 'number');
    assert.equal(typeof stats.totalTasks, 'number');
    assert.equal(typeof stats.completedTasks, 'number');
  } finally {
    server.close();
    await closeClient();
  }
});
