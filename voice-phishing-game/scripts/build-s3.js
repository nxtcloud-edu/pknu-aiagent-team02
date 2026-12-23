// 서버 없이 파일만으로 도는 소개 페이지와 게임을 s3-site 폴더에 만든다. AI 피해자는 빠지고 정해진 대답을 쓴다.
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const out = new URL('s3-site/', root);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const write = (path, text) => writeFileSync(new URL(path, out), text);
function swap(text, from, to) {
  if (text.split(from).length !== 2) throw new Error(`한 번만 나와야 합니다: ${from}`);
  return text.replace(from, () => to);
}

rmSync(out, { recursive: true, force: true });
cpSync(new URL('intro/', root), out, { recursive: true });
cpSync(new URL('public/', root), new URL('play/', out), { recursive: true });

// 판정 규칙을 브라우저에서 돌린다.
let engine = swap(read('src/engine.js'), "import { readFileSync } from 'node:fs';", "import * as data from './data.js';");
engine = swap(engine, "JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'))", 'data[name]');
write('play/engine.js', engine);
write('play/reply.js', read('src/reply.js'));
write('play/data.js', ['tactics', 'cases'].map((name) => `export const ${name} = ${JSON.stringify(JSON.parse(read(`data/${name}.json`)))};\n`).join(''));
write('play/api.js', `import { listCases, play } from './engine.js';

export async function api(path, body) {
  if (path === '/api/health') return { ok: true, ai: false };
  if (path === '/api/cases') return listCases();
  return play(body.caseId, body.lines, { hangup: body.hangup === true, easy: body.easy === true });
}
`);
write('play/index.html', swap(read('public/index.html'), '  <link rel="stylesheet"', `  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; base-uri 'none'; form-action 'self'">\n  <link rel="stylesheet"`));
console.log('s3-site 폴더를 만들었습니다. 안의 파일을 모두 S3 버킷에 올리세요.');
