// ACP(Agent Client Protocol)로 Kiro CLI를 부른다. JSON 한 줄씩 표준 입출력으로 주고받는다(JSON-RPC 2.0).
// 이 컴퓨터의 `kiro-cli login`을 쓰므로 키가 필요 없다. Kiro에는 도구를 하나도 주지 않아 대사만 쓸 수 있다.
import { spawn } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';

const AGENT = 'victim';
const SPEC = { name: AGENT, description: '게임 속 인물의 대사만 쓴다', prompt: '당신은 게임 속 인물의 대사만 씁니다.', tools: [], allowedTools: [], resources: [], mcpServers: {}, includeMcpJson: false, hooks: {} };
const PREFIX = 'voice-phishing-game-kiro-';
const FORCE = { recursive: true, force: true };

const alive = (pid) => {
  try { process.kill(pid, 0); return true; } catch (error) { return error.code === 'EPERM'; }
};
const remove = (path) => {
  try { rmSync(path, FORCE); } catch { /* Kiro가 아직 쓰는 파일은 서버를 끄거나 다시 켤 때 지운다 */ }
};

/** 평소 Kiro 설정과 섞이지 않는 임시 폴더. 꺼진 서버가 남긴 폴더도 여기서 치운다. */
function makeHome() {
  for (const name of readdirSync(tmpdir())) {
    if (name.startsWith(PREFIX) && !alive(Number(name.slice(PREFIX.length)))) remove(join(tmpdir(), name));
  }
  const home = join(tmpdir(), PREFIX + process.pid);
  for (const dir of ['agents', 'settings', 'work']) mkdirSync(join(home, dir), { recursive: true });
  writeFileSync(join(home, 'agents', `${AGENT}.json`), JSON.stringify(SPEC));
  writeFileSync(join(home, 'settings', 'cli.json'), JSON.stringify({ 'chat.disableInheritingDefaultResources': true }));
  return home;
}

const failure = (message, status) => Object.assign(new Error(message), { status });

export function connectKiro({ command = 'kiro-cli', args = [], timeout }) {
  let engine; // 켜져 있는 Kiro. 꺼지면 다음에 부를 때 다시 켠다.

  function start(model) {
    const home = makeHome();
    // 다른 AI의 키는 넘기지 않는다.
    const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^(AWS|ANTHROPIC)_/i.test(name)));
    const child = spawn(command, [...args, 'acp', '--agent', AGENT, ...(model ? ['--model', model] : [])], {
      cwd: join(home, 'work'), env: { ...env, KIRO_HOME: home }, stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true,
    });
    const waiting = new Map();
    const texts = new Map(); // 통화마다 받은 대사
    let id = 0;

    const send = (message) => child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...message })}\n`);
    const request = (method, params) => new Promise((resolve, reject) => {
      id += 1;
      waiting.set(id, { resolve, reject });
      send({ id, method, params });
    });
    const stop = () => { child.kill(); remove(home); };
    const over = (error) => {
      if (engine === self) engine = undefined;
      process.off('exit', stop);
      for (const { reject } of waiting.values()) reject(error);
      waiting.clear();
      remove(home);
    };
    // 설치하지 않았으면 다시 불러도 소용없으니 권한 오류처럼 다룬다.
    child.on('error', (error) => over(failure('Kiro CLI를 실행하지 못했습니다.', error.code === 'ENOENT' ? 401 : 500)));
    child.on('exit', () => over(failure('Kiro가 꺼졌습니다.', 500)));
    child.stdin.on('error', () => {});
    process.on('exit', stop);
    // 켜져 있는 Kiro 때문에 서버가 꺼지지 못하는 일이 없게 한다. 부르는 동안은 아래 타이머가 붙잡는다.
    for (const handle of [child, child.stdin, child.stdout]) handle.unref();

    createInterface({ input: child.stdout }).on('line', (line) => {
      let message;
      try { message = JSON.parse(line); } catch { return; }
      const { method, params } = message;
      if (!method) {
        const { resolve, reject } = waiting.get(message.id) ?? {};
        waiting.delete(message.id);
        const { error } = message;
        if (error) reject?.(failure('Kiro 오류', error.code === -32000 || /auth|log ?in/i.test(error.message) ? 401 : 500));
        else resolve?.(message.result);
      } else if (message.id !== undefined) {
        // 도구를 주지 않았으니 허락을 물어도 모두 거절한다.
        send({ id: message.id, ...(method === 'session/request_permission' ? { result: { outcome: { outcome: 'cancelled' } } } : { error: { code: -32601, message: 'Method not found' } }) });
      } else if (method === 'session/update' && params.update.sessionUpdate === 'agent_message_chunk' && texts.has(params.sessionId)) {
        texts.set(params.sessionId, texts.get(params.sessionId) + (params.update.content.text ?? ''));
      }
    });

    const ready = request('initialize', { protocolVersion: 1, clientCapabilities: { fs: { readTextFile: false, writeTextFile: false }, terminal: false }, clientInfo: { name: 'voice-phishing-game', version: '0.1.0' } });
    ready.catch(() => {});
    const self = {
      async ask(prompt) {
        await ready;
        const { sessionId, modes } = await request('session/new', { cwd: join(home, 'work'), mcpServers: [] });
        // 우리 설정으로 열리지 않았으면 도구가 켜져 있을 수 있으니 쓰지 않는다.
        if (modes?.currentModeId !== AGENT) throw failure('Kiro 설정을 읽지 못했습니다.', 500);
        texts.set(sessionId, '');
        const timer = setTimeout(() => send({ method: 'session/cancel', params: { sessionId } }), timeout);
        try {
          const { stopReason } = prompt ? await request('session/prompt', { sessionId, prompt: [{ type: 'text', text: prompt }] }) : { stopReason: 'end_turn' };
          return { stop_reason: stopReason, content: [{ type: 'text', text: texts.get(sessionId) }] };
        } finally {
          clearTimeout(timer);
          texts.delete(sessionId);
          // Kiro가 남긴 통화 기록을 바로 지운다.
          for (const ext of ['json', 'jsonl', 'lock']) remove(join(home, 'sessions', 'cli', `${sessionId}.${ext}`));
        }
      },
      stop,
    };
    return self;
  }

  /** Claude API와 같은 모양으로 받고 돌려준다. 물을 말이 없으면 연결만 확인해 크레딧을 쓰지 않는다. */
  return async ({ model, system = [], messages }) => {
    engine ??= start(model);
    const current = engine;
    let timer;
    const late = new Promise((_, reject) => { timer = setTimeout(() => { current.stop(); reject(failure('Kiro가 늦습니다.', 504)); }, timeout * 2); });
    const prompt = system.length ? [...system.map((s) => s.text), ...messages.map((m) => m.content), '대사만 쓰세요.'].join('\n\n') : '';
    try {
      return await Promise.race([current.ask(prompt), late]);
    } finally {
      clearTimeout(timer);
    }
  };
}
