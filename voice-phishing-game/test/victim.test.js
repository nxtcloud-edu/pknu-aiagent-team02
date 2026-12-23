import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { createApp } from '../src/server.js';
import { makeVictim } from '../src/victim.js';

const listen = async (server, t) => {
  server.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  return `http://127.0.0.1:${server.address().port}`;
};

test('키가 없으면 AI를 쓰지 않는다', () => {
  assert.equal(makeVictim({ apiKey: '' }), null);
});

test('AI는 대사만 바꾸고 판정은 바꾸지 않는다', async (t) => {
  const asked = [];
  let answer;
  const say = (text, stop_reason = 'end_turn') => ({ id: 'm', type: 'message', role: 'assistant', model: 'x', stop_reason, content: [{ type: 'text', text }], usage: { input_tokens: 1, output_tokens: 1 } });
  // 진짜 API 대신 답하는 서버
  const fake = await listen(createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    asked.push({ url: req.url, beta: req.headers['anthropic-beta'], body: JSON.parse(body) });
    res.writeHead(answer ? 200 : 500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(answer ?? { type: 'error', error: { type: 'api_error', message: 'x' } }));
  }), t);
  const victim = makeVictim({ apiKey: 'test-key', baseURL: fake, dailyLimit: 7 });
  const base = await listen(createApp({ victim }), t);
  const play = async (body) => (await fetch(`${base}/api/play`, { method: 'POST', body: JSON.stringify({ caseId: 'loan', ...body }) })).json();
  const scripted = '대출요? 안 그래도 이자가 버거운데… 어디시라고요?';
  t.mock.method(console, 'error', () => {});

  assert.equal((await (await fetch(`${base}/api/health`)).json()).ai, true);

  answer = say('  대출이요?\n어느 은행이신데요? ');
  const first = await play({ lines: ['대출 안내입니다'] });
  assert.equal(first.transcript[0].victim, '대출이요? 어느 은행이신데요?');
  assert.equal(first.stage, 1);
  const { url, beta, body } = asked[0];
  assert.match(url, /^\/v1\/messages/);
  assert.match(beta, /server-side-fallback/);
  assert.equal(body.model, 'claude-opus-5-6');
  assert.match(body.messages[0].content, /대출 안내입니다/);

  await play({ lines: ['대출 안내입니다', '안녕하세요'], replies: ['어느 은행이신데요?'] });
  assert.match(asked[1].body.messages[0].content, /어느 은행이신데요/);

  // 쓸 수 없는 대답이면 정해진 대답으로 돌아간다.
  for (const bad of [say('네, 지금 바로 보낼게요.'), say('123-456-789012로요?'), say('어', 'refusal'), say('가'.repeat(300)), null]) {
    answer = bad;
    assert.equal((await play({ lines: ['대출 안내입니다'] })).transcript[0].victim, scripted);
  }
  assert.equal(asked.length, 7);

  // 하루 한도를 넘기거나 통화가 끝났으면 부르지 않는다.
  answer = say('네?');
  assert.equal((await play({ lines: ['대출 안내입니다'] })).transcript[0].victim, scripted);
  assert.equal((await play({ lines: ['대출 안내입니다'], hangup: true })).status, 'hungup');
  assert.equal(asked.length, 7);
});
