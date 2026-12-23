import { readFileSync } from 'node:fs';
import { answer, introduce, understand } from './reply.js';

const load = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));

export const MAX_TURNS = 12;
export const MAX_LENGTH = 200;
export const SUSPICION_LIMIT = 100;
const EXTRA_WORD_POINTS = 10; // 같은 수법의 표현이 한 멘트에 또 나올 때
const REPEAT_SIMILARITY = 0.85;
const WARY = 60; // 이때부터 피해자가 대놓고 의심한다
const EASY_SENSITIVITY = 0.35; // 초보자 모드: 100% 멘트로 네 단계를 모두 밟을 수 있는 경계심

// 단어가 아니라 대화의 흐름 때문에 붙는 점수
const CONTEXT = {
  sudden: { name: '갑작스러운 요구', points: 60, lesson: '설명도 없이 돈이나 정보부터 요구하면 사기입니다.' },
  repeat: { name: '대본 되풀이', points: 30, lesson: '내 대답과 상관없이 같은 말을 되풀이하면 대본을 읽는 전화일 수 있습니다.' },
  abuse: { name: '욕설·윽박', points: 50, lesson: '상대가 화를 내거나 윽박지르면 바로 끊어도 됩니다.' },
  nonsense: { name: '알 수 없는 말', points: 20, lesson: '말이 이어지지 않는 전화는 길게 받아 줄 이유가 없습니다.' },
  aimless: { name: '용건을 흐리는 말', points: 15, lesson: '용건과 소속을 분명히 밝히지 않는 전화는 끊습니다.' },
};
const ABUSE = /시발|씨발|병신|개새|새끼|닥쳐|죽여|죽을래|멍청/;

export const tactics = load('tactics').map((t) => ({ ...t, regexes: t.patterns.map((p) => new RegExp(p)) }));
export const cases = load('cases');

export class InvalidPlay extends Error {}

// 띄어쓰기나 특수문자를 끼워 넣어도 같은 말로 본다.
export const normalize = (text) => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

function similarity(a, b) {
  if (a === b) return 1;
  const pairs = (s) => new Set(Array.from({ length: Math.max(s.length - 1, 0) }, (_, i) => s.slice(i, i + 2)));
  const [x, y] = [pairs(a), pairs(b)];
  if (!x.size || !y.size) return 0;
  return (2 * [...x].filter((p) => y.has(p)).length) / (x.size + y.size);
}

/** 멘트에 들어 있는, 피해자가 들어본 표현과 단어별 점수 */
export function findWords(line) {
  const text = normalize(line);
  return tactics.flatMap((t) => {
    const words = new Set(t.regexes.map((r) => text.match(r)?.[0]).filter(Boolean));
    return [...words].map((word, i) => ({
      id: t.id, name: t.name, word, points: i ? EXTRA_WORD_POINTS : t.points, demand: Boolean(t.demand), lesson: t.lesson,
    }));
  });
}

/** 단어 점수에 대화 맥락 점수를 더한 의심 사유 목록 */
function judge(line, { stage, previous, sensitivity }) {
  const text = normalize(line);
  const reasons = findWords(line);
  const add = (key) => reasons.push({ id: key, ...CONTEXT[key] });

  if (reasons.some((r) => r.demand && !stage.tactics.includes(r.id))) add('sudden');
  if (previous.some((p) => similarity(normalize(p), text) >= REPEAT_SIMILARITY)) add('repeat');
  if (ABUSE.test(text)) add('abuse');
  if (!/[가-힣]/.test(text)) add('nonsense');
  // 통화에서 자연스러운 말은 종류마다 한 번씩 의심받지 않는다.
  const chat = understand(line);
  const excused = !previous.length || (chat.ok && !previous.some((p) => understand(p).id === chat.id));
  if (!reasons.length && !excused) add('aimless');

  return reasons.map((r) => ({ ...r, points: Math.round(r.points * sensitivity) }));
}

// 초보자 모드에서 사건과 상관없는 보기로 나오는 말. 단계마다 하나씩 쓴다.
const UNRELATED = ['저녁은 드셨어요?', '오늘 날씨가 좋네요.', '주말에 뭐 하세요?', '제가 잘못 걸었습니다.'];

/**
 * 실제 사건과의 일치도. 속을 확률이 아니라, 지금 단계에서 실제로 쓰인 수법인지를 뜻한다.
 * 이 단계의 수법이면 100, 같은 사건의 다른 단계 수법이면 50, 사건에 없는 말이면 0.
 */
export function match(line, stages, index) {
  const ids = new Set(findWords(line).map((w) => w.id));
  const uses = (stage) => stage.tactics.some((id) => ids.has(id));
  return uses(stages[index]) ? 100 : stages.some(uses) ? 50 : 0;
}

/** 초보자 모드의 보기. 화면은 일치도마다 하나씩, 아직 하지 않은 말을 뽑아 쓴다. */
function choices(stages, index) {
  const isDemand = (stage) => stage.tactics.some((id) => tactics.find((t) => t.id === id).demand);
  // 순서가 틀린 보기: 뒤 단계에서 먼저 찾고, 바로 끊기는 요구 단계는 피한다.
  const others = [...stages.slice(index + 1), ...stages.slice(0, index).reverse()].filter((s) => !isDemand(s));
  const early = others.flatMap((s) => s.easy).filter((text) => match(text, stages, index) === 50);
  return [...stages[index].easy, ...early, UNRELATED[index]].map((text) => ({ text, match: match(text, stages, index) }));
}

export const listCases = () =>
  cases.map(({ id, file, type, level, victim, age, job, profile, loss, time, greeting, stages }) => ({
    id, file, type, level, victim, age, job, profile, loss, time, greeting,
    maxTurns: MAX_TURNS,
    stages: stages.map(({ name, task }, i) => ({ name, task, easy: choices(stages, i) })),
  }));

/**
 * 지금까지의 멘트를 처음부터 다시 판정한다.
 * 서버가 통화 상태를 저장하지 않으므로 어느 인스턴스가 요청을 받아도 결과가 같다.
 *
 * 성공 조건은 두 모드가 같다. 의심이 100이 되기 전에 네 단계를 모두 끝내면 피해자가 돈을 보낸다(sent).
 */
export function play(caseId, lines, { hangup = false, easy = false } = {}) {
  const file = cases.find((c) => c.id === caseId);
  if (!file) throw new InvalidPlay('없는 사건입니다.');
  if (!Array.isArray(lines) || lines.length > MAX_TURNS) throw new InvalidPlay('멘트 목록이 올바르지 않습니다.');

  const sensitivity = easy ? Math.min(file.sensitivity, EASY_SENSITIVITY) : file.sensitivity;
  const transcript = [];
  let memo = {};
  let doubted = false;
  let stage = 0;
  let suspicion = 0;
  let status = 'talking';

  lines.forEach((line, i) => {
    if (status !== 'talking') throw new InvalidPlay('이미 끝난 통화입니다.');
    if (typeof line !== 'string' || !normalize(line) || line.length > MAX_LENGTH) {
      throw new InvalidPlay(`멘트는 1~${MAX_LENGTH}자로 입력하세요.`);
    }

    const current = file.stages[stage];
    const reasons = judge(line, { stage: current, previous: lines.slice(0, i), sensitivity });
    const advanced = reasons.some((r) => current.tactics.includes(r.id));
    const before = suspicion;
    suspicion = Math.min(SUSPICION_LIMIT, suspicion + reasons.reduce((sum, r) => sum + r.points, 0));
    if (advanced) stage += 1;

    const doubt = file.suspect.replace('{source}', file.source);
    const sent = stage === file.stages.length;
    const caught = !sent && suspicion >= SUSPICION_LIMIT;
    const led = sent || (advanced && suspicion < WARY); // 속아서 끌려가는 중
    if (sent) [status, suspicion] = ['sent', Math.min(suspicion, SUSPICION_LIMIT - 1)];
    else if (caught) [status, suspicion] = ['caught', SUSPICION_LIMIT];
    else if (i === MAX_TURNS - 1) status = 'timeout';

    const { plot } = memo; // 이번 말을 하기 전까지의 이야기
    memo = introduce(line, memo);
    let victim;
    if (status === 'timeout') victim = '더 들을 얘기가 없네요. 끊겠습니다.';
    else {
      victim = answer({
        file, line, memo, plot, stage, moved: advanced, over: caught, led, wary: before >= WARY, doubt, said: transcript.map((t) => t.victim),
        reasons: reasons.map((r) => ({ ...r, main: current.tactics.includes(r.id) })),
      });
      if (!caught && !led && !doubted && suspicion >= WARY) [victim, doubted] = [`${victim} ${doubt}`, true];
    }
    transcript.push({ you: line, victim, led, stage: current.name, reasons: reasons.map(({ name, word, points, lesson }) => ({ name, word, points, lesson })) });
  });

  if (hangup && status === 'talking') status = 'hungup';
  const state = { status, stage, suspicion, turnsLeft: MAX_TURNS - lines.length, transcript };
  if (status !== 'talking') {
    state.report = { basis: file.basis, stages: file.stages.map(({ name, fact }) => ({ name, fact })), quiz: file.quiz };
  }
  return state;
}
