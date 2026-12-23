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

test('Bedrock은 API 키 없이 AWS 권한으로 부른다', async (t) => {
  let asked;
  const fake = await listen(createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    asked = { url: decodeURIComponent(req.url), auth: req.headers.authorization, key: req.headers['x-api-key'], body: JSON.parse(body) };
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ id: 'm', type: 'message', role: 'assistant', model: 'x', stop_reason: 'end_turn', content: [{ type: 'text', text: '어디시라고요?' }], usage: { input_tokens: 1, output_tokens: 1 } }));
  }), t);
  const victim = makeVictim({ provider: 'bedrock', apiKey: 'must-not-be-sent', baseURL: fake, awsRegion: 'us-east-1', awsAccessKey: 'test', awsSecretKey: 'test' });
  const base = await listen(createApp({ victim }), t);
  const state = await (await fetch(`${base}/api/play`, { method: 'POST', body: JSON.stringify({ caseId: 'loan', lines: ['대출 안내입니다'] }) })).json();
  assert.equal(state.transcript[0].victim, '어디시라고요?');
  assert.equal(asked.url, '/model/global.anthropic.claude-opus-5-6/invoke');
  assert.match(asked.auth, /^AWS4-HMAC-SHA256/);
  assert.equal(asked.key, undefined);
  assert.equal(asked.body.fallbacks, undefined);
});

test('권한이 없으면 AI를 쉬고 화면에도 알린다', async (t) => {
  let asked = 0;
  const fake = await listen(createServer((req, res) => {
    asked += 1;
    res.writeHead(403, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ type: 'error', error: { type: 'permission_error', message: 'x' } }));
  }), t);
  t.mock.method(console, 'error', () => {});
  const victim = makeVictim({ provider: 'anthropic', apiKey: 'test-key', baseURL: fake });
  const base = await listen(createApp({ victim }), t);
  const health = async () => (await (await fetch(`${base}/api/health`)).json()).ai;
  assert.equal(await health(), true);
  await victim.check();
  assert.equal(await health(), false);
  const body = JSON.stringify({ caseId: 'loan', lines: ['대출 안내입니다'] });
  const state = await (await fetch(`${base}/api/play`, { method: 'POST', body })).json();
  assert.match(state.transcript[0].victim, /이자가 버거운데/);
  assert.equal(asked, 1);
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
  const victim = makeVictim({ apiKey: 'test-key', baseURL: fake, dailyLimit: 9 });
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
  for (const bad of [say('네, 방금 보냈어요.'), say('123-456-789012로요?'), say('어', 'refusal'), say('가'.repeat(300)), null]) {
    answer = bad;
    assert.equal((await play({ lines: ['대출 안내입니다'] })).transcript[0].victim, scripted);
  }
  assert.equal(asked.length, 7);

  // 돈을 보냈다는 말은 규칙이 송금으로 정했을 때만 쓴다. 초보자 모드도 AI가 대답한다.
  const own = ['대출 상담 전화입니다', '앱 설치 부탁드려요', '계약 위반이세요', '계좌로 입금해 주세요'];
  answer = say('그럼… 방금 보냈어요. 이제 된 거죠?');
  const sent = await play({ lines: own, easy: true });
  assert.deepEqual([sent.status, sent.transcript[3].victim], ['sent', '그럼… 방금 보냈어요. 이제 된 거죠?']);
  assert.match(asked[7].body.messages[1].content, /시킨 대로 했다/);
  answer = say('누가 보냈어요?');
  assert.equal((await play({ lines: ['대출 안내입니다'] })).transcript[0].victim, '누가 보냈어요?');

  // 하루 한도를 넘기거나 통화가 끝났으면 부르지 않는다.
  answer = say('네?');
  assert.equal((await play({ lines: ['대출 안내입니다'] })).transcript[0].victim, scripted);
  assert.equal((await play({ lines: ['대출 안내입니다'], hangup: true })).status, 'hungup');
  assert.equal(asked.length, 9);
});
