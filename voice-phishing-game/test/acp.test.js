import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { play } from '../src/engine.js';
import { makeVictim } from '../src/victim.js';

const FAKE = new URL('fake-kiro.js', import.meta.url).pathname.replace(/^\/(?=\w:)/, '');

function setup(t, mode) {
  const dir = mkdtempSync(join(tmpdir(), 'acp-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const log = join(dir, 'log');
  t.mock.method(console, 'error', () => {});
  const victim = makeVictim({ provider: 'kiro', command: process.execPath, args: [decodeURIComponent(FAKE), log, mode ?? 'ok'] });
  const say = (line) => victim('loan', play('loan', [line]), []);
  return { victim, say, asked: () => readFileSync(log, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) };
}

test('ACP로 Kiro에게 대사를 받고, 도구는 거절하고, 통화 기록은 지운다', async (t) => {
  process.env.ANTHROPIC_API_KEY = 'must-not-be-sent';
  t.after(() => delete process.env.ANTHROPIC_API_KEY);
  const { victim, say, asked } = setup(t);
  await victim.check();
  assert.ok(!asked().some((m) => m.method === 'session/prompt'), '연결 확인에는 크레딧을 쓰지 않는다');

  assert.equal(await say('대출 안내입니다'), '대출이요? 어느 은행이신데요?');
  await new Promise((r) => setTimeout(r, 100));
  const log = asked();
  const { text } = log.find((m) => m.method === 'session/prompt').params.prompt[0];
  assert.match(text, /대출 안내입니다/);
  assert.match(text, /지금 마음/);
  assert.equal(log.find((m) => m.result?.outcome).result.outcome.outcome, 'cancelled');
  assert.equal(log[0].key, undefined);
  assert.deepEqual(JSON.parse(readFileSync(join(log[0].home, 'agents', 'victim.json'), 'utf8')).tools, []);
  assert.deepEqual(readdirSync(join(log[0].home, 'sessions', 'cli')), []);

  // Kiro가 꺼지면 이번만 정해진 대답을 쓰고, 다음 말에 다시 켠다.
  assert.equal(await say('꺼져'), null);
  assert.equal(await say('대출 안내입니다'), '대출이요? 어느 은행이신데요?');
  assert.equal(victim.ready(), true);
});

test('Kiro에 로그인하지 않았거나 설치하지 않았으면 정해진 대답을 쓴다', async (t) => {
  const { victim, say } = setup(t, 'logout');
  await victim.check();
  assert.equal(victim.ready(), false);
  assert.equal(await say('대출 안내입니다'), null);

  const missing = makeVictim({ provider: 'kiro', command: 'no-such-kiro' });
  await missing.check();
  assert.equal(missing.ready(), false);
  assert.ok(!existsSync(join(tmpdir(), `voice-phishing-game-kiro-${process.pid}`, 'sessions', 'cli', 's1.jsonl')));
});

test('도구가 켜진 다른 설정으로 열리면 쓰지 않는다', async (t) => {
  const { say } = setup(t, 'tools');
  assert.equal(await say('대출 안내입니다'), null);
});
