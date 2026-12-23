// 시험용 가짜 Kiro. 받은 말을 LOG 파일에 적고, ACP로 정해진 답을 한다.
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';

const [log, mode] = process.argv.slice(2);
const send = (message) => process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', ...message })}\n`);
const sessions = join(process.env.KIRO_HOME, 'sessions', 'cli');
let count = 0;
createInterface({ input: process.stdin }).on('line', (line) => {
  const { id, method, params, result } = JSON.parse(line);
  appendFileSync(log, `${JSON.stringify({ method, params, result, home: process.env.KIRO_HOME, key: process.env.ANTHROPIC_API_KEY })}\n`);
  if (method === 'initialize') return send({ id, result: { protocolVersion: 1 } });
  if (method === 'session/new') {
    if (mode === 'logout') return send({ id, error: { code: -32000, message: 'Authentication required' } });
    count += 1;
    return send({ id, result: { sessionId: `s${count}`, modes: { currentModeId: mode === 'tools' ? 'kiro_default' : 'victim' } } });
  }
  if (method === 'session/prompt') {
    if (params.prompt[0].text.includes('꺼져')) process.exit(1);
    mkdirSync(sessions, { recursive: true });
    writeFileSync(join(sessions, `${params.sessionId}.jsonl`), params.prompt[0].text);
    send({ id: 'ask', method: 'session/request_permission', params: { sessionId: params.sessionId, options: [{ optionId: 'yes', kind: 'allow_once' }] } });
    for (const text of ['대출이요? ', '어느 은행이신데요?']) send({ method: 'session/update', params: { sessionId: params.sessionId, update: { sessionUpdate: 'agent_message_chunk', content: { type: 'text', text } } } });
    send({ id, result: { stopReason: 'end_turn' } });
  }
});
