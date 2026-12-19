import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import express from 'express';
import createAccessGuard from '../src/middlewares/access.middleware.js';

const password = 'test-password-only-12345678901234567890';

const authorization = 'Basic ' +
  Buffer.from(`masar:${password}`).toString('base64');

async function startServer(t) {
  const app = express();

  app.use(createAccessGuard(password));

  app.get('/', (req, res) => res.sendStatus(200));
  app.post('/', (req, res) => res.sendStatus(200));

  const server = app.listen(0, '127.0.0.1');

  await once(server, 'listening');

  t.after(() => new Promise(resolve => server.close(resolve)));

  return `http://127.0.0.1:${server.address().port}`;
}

test('access guard rejects unauthorized requests', async t => {
  const url = await startServer(t);

  const response = await fetch(url);

  assert.equal(response.status, 401);
  assert.ok(response.headers.get('www-authenticate'));

  const invalid = await fetch(url, {
    headers: {
      Authorization: 'Basic invalid'
    }
  });

  assert.equal(invalid.status, 401);
});

test('access guard accepts valid credentials', async t => {
  const url = await startServer(t);

  const response = await fetch(url, {
    headers: { Authorization: authorization }
  });

  assert.equal(response.status, 200);
});

test('CSRF protection rejects unsafe requests without header', async t => {
  const url = await startServer(t);

  const blocked = await fetch(url, {
    method: 'POST',
    headers: { Authorization: authorization }
  });

  assert.equal(blocked.status, 403);

  const allowed = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: authorization,
      'X-Masar-Request': '1'
    }
  });

  assert.equal(allowed.status, 200);
});

test('rate limiter blocks repeated incorrect credentials', async t => {
  const url = await startServer(t);

  for (let i = 0; i < 10; i++) {
    const response = await fetch(url, {
      headers: { Authorization: 'Basic invalid' }
    });

    assert.equal(response.status, 401);
  }

  const blocked = await fetch(url, {
    headers: { Authorization: 'Basic invalid' }
  });

  assert.equal(blocked.status, 429);
});
