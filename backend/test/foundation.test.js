import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';

// No database connection is made by app.js; these are HTTP middleware tests.
Object.assign(process.env, {
  NODE_ENV: 'test', LOG_LEVEL: 'silent',
  DB_NAME: 'progress_unused', DB_USER: 'unused', DB_PASSWORD: 'unused'
});

const { default: express } = await import('express');
const { z } = await import('zod');
const { default: createApp } = await import('../src/app.js');
const { default: validate } = await import('../src/middlewares/validate.middleware.js');
const { default: errorHandler } = await import('../src/middlewares/error.middleware.js');

async function run(app, fn) {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await fn('http://127.0.0.1:' + server.address().port);
  } finally {
    await new Promise((resolve, reject) => server.close(err => err ? reject(err) : resolve()));
  }
}

test('unknown route returns the approved JSON error and request ID', async () => {
  await run(createApp(), async base => {
    const response = await fetch(base + '/api/v1/unknown');
    assert.equal(response.status, 404);
    assert.ok(response.headers.get('x-request-id'));
    assert.deepEqual(await response.json(), {
      success: false, error: { code: 'ROUTE_NOT_FOUND', message: 'Route not found' }
    });
  });
});

test('malformed JSON returns a safe validation error', async () => {
  await run(createApp(), async base => {
    const response = await fetch(base + '/api/v1/unknown', {
      method: 'POST', headers: {'Content-Type': 'application/json'}, body: '{'
    });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error.code, 'VALIDATION_ERROR');
  });
});

test('strict Zod validation passes parsed values and rejects extra properties', async () => {
  const app = express();
  app.use(express.json());
  app.post('/test', validate({body: z.object({name: z.string().trim().min(1)}).strict()}), (req, res) => {
    res.json({success: true, data: req.validated.body});
  });
  app.use(errorHandler);
  await run(app, async base => {
    const send = body => fetch(base + '/test', {
      method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(body)
    });
    const valid = await send({name:'  Redis  '});
    assert.deepEqual(await valid.json(), {success:true,data:{name:'Redis'}});
    const invalid = await send({name:'Redis',userId:7});
    assert.equal(invalid.status, 400);
    assert.equal((await invalid.json()).error.code,'VALIDATION_ERROR');
  });
});

test('unexpected error does not leak a private message', async () => {
  const app = express();
  app.get('/test', (req,res) => { throw new Error('private database information'); });
  app.use(errorHandler);
  await run(app, async base => {
    const response = await fetch(base + '/test');
    assert.equal(response.status,500);
    assert.deepEqual(await response.json(), {
      success: false, error: {code:'INTERNAL_SERVER_ERROR',message:'Internal server error'}
    });
  });
});
