import { createServer } from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { extname } from 'node:path';
import { gzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { InvalidPlay, MAX_LENGTH, listCases, play } from './engine.js';
import { makeVictim } from './victim.js';

const MAX_BODY = 32 * 1024;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.txt': 'text/plain' };
const PUBLIC = new URL('../public/', import.meta.url);

// 시작할 때 읽어 둔 파일만 내보내므로 다른 경로의 파일은 요청할 수 없다.
const files = new Map(
  readdirSync(PUBLIC, { recursive: true })
    .map((name) => name.replaceAll('\\', '/'))
    .filter((name) => TYPES[extname(name)])
    .map((name) => {
      const body = readFileSync(new URL(name, PUBLIC));
      return [`/${name}`, { type: TYPES[extname(name)], body, gzip: gzipSync(body) }];
    }),
);
files.set('/', files.get('/index.html'));

const HEADERS = {
  'Content-Security-Policy': "default-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-cache',
};

function send(res, status, body, type = 'application/json') {
  res.writeHead(status, { ...HEADERS, 'Content-Type': `${type}; charset=utf-8` });
  res.end(type === 'application/json' ? JSON.stringify(body) : body);
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw new InvalidPlay('요청이 너무 큽니다.');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8')) ?? {};
  } catch {
    throw new InvalidPlay('JSON 형식이 아닙니다.');
  }
}

// 앞서 피해자가 한 대답. 화면에서 온 값이라 모양이 맞을 때만 쓴다.
const pastReplies = (replies, count) =>
  Array.isArray(replies) && replies.length === count && replies.every((r) => typeof r === 'string' && r.length <= MAX_LENGTH) ? replies : [];

/** victim: AI 피해자. 없으면 정해진 대답만 쓴다. */
export const createApp = ({ victim = null } = {}) =>
  createServer(async (req, res) => {
    try {
      const path = req.url.split('?')[0];
      if (req.method === 'GET' && path === '/api/health') return send(res, 200, { ok: true, ai: Boolean(victim) });
      if (req.method === 'GET' && path === '/api/cases') return send(res, 200, listCases());
      if (req.method === 'POST' && path === '/api/play') {
        const { caseId, lines, replies, hangup, easy } = await readJson(req);
        const state = play(caseId, lines, { hangup: hangup === true, easy: easy === true });
        if (victim && state.status === 'talking' && lines.length && !(easy === true && state.transcript.at(-1).led)) {
          const last = state.transcript.at(-1);
          last.victim = (await victim(caseId, state, pastReplies(replies, lines.length - 1))) ?? last.victim;
        }
        return send(res, 200, state);
      }
      const file = req.method === 'GET' && files.get(path);
      if (file) {
        const zipped = /\bgzip\b/.test(req.headers['accept-encoding'] ?? '');
        res.setHeader('Vary', 'Accept-Encoding');
        if (zipped) res.setHeader('Content-Encoding', 'gzip');
        return send(res, 200, zipped ? file.gzip : file.body, file.type);
      }
      send(res, 404, { error: '없는 주소입니다.' });
    } catch (error) {
      if (error instanceof InvalidPlay) return send(res, 400, { error: error.message });
      console.error(error); // 플레이어가 쓴 멘트는 로그에 남기지 않는다.
      send(res, 500, { error: '서버 오류가 났습니다.' });
    }
  });

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  // 클라우드는 PORT를 넣어 준다. 내 PC에서는 외부에 열지 않는다.
  const port = Number(process.env.PORT) || 8080;
  const host = process.env.PORT ? '0.0.0.0' : '127.0.0.1';
  const victim = makeVictim();
  const app = createApp({ victim }).listen(port, host, () => {
    console.log(`게임 주소: http://localhost:${port}`);
    console.log(victim ? '피해자 대답: AI' : '피해자 대답: 정해진 대답 (.env에 ANTHROPIC_API_KEY를 넣으면 AI로 바뀝니다)');
  });
  app.on('error', (error) => {
    console.error(error.code === 'EADDRINUSE' ? `${port}번 포트를 이미 쓰고 있습니다.` : error);
    process.exit(1);
  });
  process.on('SIGTERM', () => app.close(() => process.exit(0)));
}
