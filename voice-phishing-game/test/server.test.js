import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../src/server.js';

test('서버가 화면과 게임 API를 제공한다', async (t) => {
  const app = createApp().listen(0, '127.0.0.1');
  t.after(() => app.close());
  await once(app, 'listening');
  const base = `http://127.0.0.1:${app.address().port}`;
  const post = (body) => fetch(`${base}/api/play`, { method: 'POST', body });

  assert.equal((await fetch(`${base}/api/health`)).status, 200);
  assert.match(await (await fetch(base)).text(), /<!DOCTYPE html>/);
  assert.equal((await (await fetch(`${base}/api/cases`)).json()).length, 3);

  const ok = await post(JSON.stringify({ caseId: 'loan', lines: ['대출 안내입니다'] }));
  assert.equal((await ok.json()).stage, 1);

  const three = await fetch(`${base}/vendor/three.module.js`);
  assert.equal(three.status, 200);
  assert.match(three.headers.get('content-type'), /javascript/);

  assert.equal((await post('{')).status, 400);
  assert.equal((await post('null')).status, 400);
  assert.equal((await post('x'.repeat(40_000))).status, 400);
  assert.equal((await fetch(`${base}/package.json`)).status, 404);
  assert.equal((await fetch(`${base}/..%2fpackage.json`)).status, 404);
});
