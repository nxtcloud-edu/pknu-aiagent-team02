// 게임 진행: 사무실 이동 → 통화 → 결과와 복습 → 결말과 크레딧
import { T } from './kit.js';
import { homes } from './homes.js';
import { makeAirport, makeRoad, makeYard, studio } from './ending.js';
import { AGENTS, BOSS, GUARD, MOTHER, OFFICERS } from './looks.js';
import { makeOffice } from './office.js';
import { setMuted, sound, wake } from './sound.js';

const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = matchMedia('(pointer: coarse)').matches;
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const won = (amount) => `${Math.round(amount).toLocaleString('ko-KR')}만 원`;

function el(tag, text = '', className = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

async function api(path, body) {
  const res = await fetch(path, body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}

// ───────────── 화면 ─────────────
let mode = 'menu'; // menu, walk, busy, call, report, credits
let renderer;
try {
  renderer = new T.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
} catch {
  $('start').textContent = '이 브라우저에서는 3D를 켤 수 없습니다';
  throw new Error('WebGL을 쓸 수 없습니다.');
}
renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.25 : 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
const camera = new T.PerspectiveCamera(68, 1, 0.05, 40);
let baseFov = 68;
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  // 세로로 긴 화면에서는 인물이 잘리지 않게 넓힌다.
  // 통화 창에 가리지 않게 인물을 왼쪽(세로 화면은 위쪽)으로 옮긴다.
  if (mode === 'call' && innerWidth > 640) camera.setViewOffset(innerWidth, innerHeight, Math.min(200, innerWidth * 0.19), 0, innerWidth, innerHeight);
  else if (mode === 'call') camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.2, innerWidth, innerHeight);
  else camera.clearViewOffset();
  camera.fov = camera.aspect < 1 ? Math.min(82, baseFov * 1.3) : baseFov;
  camera.updateProjectionMatrix();
}
const setFov = (fov) => { baseFov = fov; resize(); };
addEventListener('resize', resize);
resize();

let files = [];
let office;
let current; // { file, desk, home, lines, state, first }
let results = [];
let set; // 결말 장면
const cast = { agents: [] }; // 얼굴 사진
const players = () => Number($('players').value);
const speaker = (turn) => `${((current.first + turn) % players()) + 1}번 상담원`;

function show(...ids) {
  for (const id of ['menu', 'hud', 'call', 'report', 'credits']) $(id).hidden = !ids.includes(id);
}
async function fade(change) {
  $('fade').classList.add('on');
  await wait(480);
  await change();
  await wait(120);
  $('fade').classList.remove('on');
}
let subtitleTimer;
function subtitle(text, seconds = 0) {
  clearTimeout(subtitleTimer);
  $('subtitle').textContent = text;
  const who = text.split(':')[0];
  const picture = who === '상담원' ? cast.agents[0] : cast[who];
  if (picture) $('subtitle').prepend(copy(picture));
  if (seconds) subtitleTimer = setTimeout(() => { $('subtitle').textContent = ''; }, seconds * 1000);
}

// ───────────── 이동과 시점 ─────────────
const me = { pos: new T.Vector3(0, 1.62, 4.3), yaw: 0, pitch: -0.05 };
const keys = new Set();
const aim = { x: 0, y: 0, sx: 0, sy: 0 };
const pads = new Map();
let stick = { x: 0, y: 0 };
let target;
let leaving = false; // 문 앞에서 문을 보고 있다
let inReach = false; // 관리책이 주먹이 닿는 곳에 있다
let blows = 0; // 이번 판에 관리책을 때린 횟수
let stride = 0;

addEventListener('keydown', (e) => {
  if (mode !== 'walk') return;
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  keys.add(e.code);
  if (e.code === 'KeyE' && !e.repeat) act();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

const view = $('view');
function turn(dx, dy, speed) {
  me.yaw -= dx * speed;
  me.pitch = T.MathUtils.clamp(me.pitch - dy * speed, -1.1, 0.9);
}
view.addEventListener('click', () => {
  if (mode !== 'walk' || touch) return;
  if (document.pointerLockElement === view) {
    act();
  } else {
    view.requestPointerLock?.()?.catch?.(() => {}); // 잠글 수 없으면 끌어서 돌린다.
  }
});
view.addEventListener('pointerdown', (e) => {
  pads.set(e.pointerId, { x: e.clientX, y: e.clientY, move: touch && e.clientX < innerWidth * 0.45 });
  view.setPointerCapture(e.pointerId);
});
addEventListener('pointermove', (e) => {
  aim.x = (e.clientX / innerWidth) * 2 - 1;
  aim.y = (e.clientY / innerHeight) * 2 - 1;
  if (mode !== 'walk') return;
  const pad = pads.get(e.pointerId);
  if (document.pointerLockElement === view) turn(e.movementX, e.movementY, 0.0022);
  else if (pad?.move) stick = { x: T.MathUtils.clamp((e.clientX - pad.x) / 60, -1, 1), y: T.MathUtils.clamp((e.clientY - pad.y) / 60, -1, 1) };
  else if (pad) {
    turn(e.clientX - pad.x, e.clientY - pad.y, 0.005);
    pad.x = e.clientX;
    pad.y = e.clientY;
  }
});
for (const type of ['pointerup', 'pointercancel']) {
  addEventListener(type, (e) => {
    if (pads.get(e.pointerId)?.move) stick = { x: 0, y: 0 };
    pads.delete(e.pointerId);
  });
}

const blocked = (x, z) => office.colliders.some(([x1, x2, z1, z2]) => x > x1 - 0.28 && x < x2 + 0.28 && z > z1 - 0.28 && z < z2 + 0.28);
function walk(dt) {
  const has = (...codes) => codes.some((code) => keys.has(code));
  const side = (has('KeyD', 'ArrowRight') ? 1 : 0) - (has('KeyA', 'ArrowLeft') ? 1 : 0) + stick.x;
  const ahead = (has('KeyW', 'ArrowUp') ? 1 : 0) - (has('KeyS', 'ArrowDown') ? 1 : 0) - stick.y;
  const size = Math.hypot(side, ahead);
  if (size > 0.1) {
    const speed = (2.6 * dt) / Math.max(1, size);
    const [sin, cos] = [Math.sin(me.yaw), Math.cos(me.yaw)];
    const [x1, x2, z1, z2] = office.bounds;
    const x = T.MathUtils.clamp(me.pos.x + (side * cos - ahead * sin) * speed, x1, x2);
    const z = T.MathUtils.clamp(me.pos.z + (-side * sin - ahead * cos) * speed, z1, z2);
    if (!blocked(x, me.pos.z)) me.pos.x = x;
    if (!blocked(me.pos.x, z)) me.pos.z = z;
    const before = Math.floor(stride);
    stride += dt * 1.9;
    if (Math.floor(stride) !== before) sound.step();
  }
  camera.position.copy(me.pos);
  if (!calm) camera.position.y += Math.sin(stride * Math.PI * 2) * 0.018;
  camera.rotation.set(me.pitch, me.yaw, 0, 'YXZ');

  target = office.desks.filter((d) => !d.done && d.stand.distanceTo(me.pos) < 1.35).sort((a, b) => a.stand.distanceTo(me.pos) - b.stand.distanceTo(me.pos))[0];
  leaving = !target && Math.abs(me.pos.x) < 0.8 && me.pos.z > 4.1 && Math.cos(me.yaw) < -0.6;
  const [dx, dz] = [office.boss.position.x - me.pos.x, office.boss.position.z - me.pos.z];
  const near = Math.hypot(dx, dz);
  inReach = !target && !leaving && near < 1.5 && (-Math.sin(me.yaw) * dx - Math.cos(me.yaw) * dz) / near > 0.75;
  $('act').hidden = !target && !leaving && !inReach;
  if (leaving) {
    $('act').textContent = touch ? '문 열고 나가기' : 'E  문 열고 나가기';
    if (me.pos.z > office.bounds[3] - 0.03) return leave(); // 그대로 걸어 나가려 할 때
  } else if (target) $('act').textContent = touch ? `${target.file.victim}에게 전화 걸기` : `E  ${target.file.victim}에게 전화 걸기`;
  else if (inReach) $('act').textContent = `${touch ? '' : 'E  '}관리책 ${blows ? '또 ' : ''}때리기`;
  $('hint').textContent = touch || document.pointerLockElement === view ? '' : '화면을 클릭하면 마우스로 둘러볼 수 있습니다. Esc로 해제합니다.';
}
$('act').addEventListener('click', act);
function act() {
  if (leaving) leave();
  else if (inReach) punch();
  else if (target) dial(target);
}

const flight = { on: false };
function fly(pos, look, seconds) {
  const helper = new T.PerspectiveCamera();
  helper.position.copy(pos);
  helper.lookAt(look);
  Object.assign(flight, { on: true, t: 0, seconds: calm ? 0.01 : seconds, p0: camera.position.clone(), q0: camera.quaternion.clone(), p1: pos.clone(), q1: helper.quaternion.clone() });
  return wait(flight.seconds * 1000 + 60);
}

// ───────────── 통화 ─────────────
function speak(text, file) {
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  if (!$('voice').checked) return;
  const speech = new SpeechSynthesisUtterance(text);
  speech.lang = 'ko-KR';
  speech.pitch = file.id === 'loan' ? 0.7 : 1.05;
  speechSynthesis.speak(speech);
}
// 통화 창: 얼굴, 말풍선, 시각
function portrait(home) {
  // 화면의 짧은 쪽에 얼굴이 꽉 차게 찍는다.
  const aspect = renderer.domElement.width / renderer.domElement.height;
  const shot = new T.PerspectiveCamera(aspect < 1 ? 15 / aspect : 15, aspect, 0.05, 20);
  const head = home.person.headTop(new T.Vector3());
  shot.position.set(head.x + 0.12, head.y - 0.18, head.z + 1.25);
  shot.lookAt(head.x, head.y - 0.21, head.z);
  home.person.animate(0, 0.01);
  renderer.render(home.scene, shot);
  const { width, height } = renderer.domElement;
  const side = Math.min(width, height) * 0.86;
  return (c) => c.drawImage(renderer.domElement, (width - side) / 2, (height - side) / 2, side, side, 0, 0, 96, 96);
}
function face(draw) {
  const canvas = el('canvas');
  canvas.width = canvas.height = 96;
  draw(canvas.getContext('2d'));
  return canvas;
}
function callTime() {
  const [h, m] = current.file.time.split(':').map(Number);
  const minutes = h * 60 + m + Math.floor(current.lines.length / 2);
  return `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}
function chat(who, text, picture, { mine = false, hit = '', dots = false } = {}) {
  const row = el('div', '', `msg${mine ? ' me' : ''}`);
  const say = el('div', text, `say${dots ? ' dots' : ''}`);
  const time = el('time', callTime());
  if (mine) row.append(el('div', who, 'who'), time, say, Object.assign(copy(picture), { ariaHidden: 'true' }));
  else row.append(Object.assign(copy(picture), { ariaHidden: 'true' }), el('div', who, 'who'), say, time);
  if (hit) row.append(el('div', hit, 'hit'));
  $('log').append(row);
  $('log').scrollTop = $('log').scrollHeight;
  return row;
}
const copy = (picture) => face((c) => c.drawImage(picture, 0, 0));
let talkingUntil = 0;
function victimSays(text) {
  chat(current.file.victim, text, current.face);
  talkingUntil = clock + Math.min(6, 0.9 + text.length * 0.09);
  speak(text, current.file);
}
function cut() {
  const { home, state } = current;
  const [pos, look] = home.shots[Math.min(state?.stage ?? 0, home.shots.length - 1)];
  current.shot = { pos: new T.Vector3(...pos), look: new T.Vector3(...look) };
}
function updateCall() {
  const { file, state, lines } = current;
  const stage = file.stages[Math.min(state?.stage ?? 0, 3)];
  const suspicion = state?.suspicion ?? 0;
  const done = ((state?.stage ?? 0) / file.stages.length) * 100;
  // 초보자 모드는 의심 대신 송금까지 얼마나 왔는지를 크게 보여 준다.
  const easy = $('easy').checked;
  $('meter-name').textContent = easy ? '성공까지' : '의심';
  $('suspicion').classList.toggle('progress', easy);
  $('suspicion').value = easy ? done : suspicion;
  $('suspicion-text').textContent = easy ? `${done}% (의심 ${suspicion})` : `${suspicion} / 100`;
  $('stage').textContent = `${Math.min((state?.stage ?? 0) + 1, 4)}단계 ${stage.name}`;
  $('task').textContent = stage.task;
  $('steps').replaceChildren(...file.stages.map((_, i) => el('li', '', i < (state?.stage ?? 0) ? 'done' : i === (state?.stage ?? 0) ? 'now' : '')));
  $('turns').textContent = `${players() > 1 ? `${speaker(lines.length)} 차례 · ` : ''}${file.maxTurns - lines.length}마디 남음`;
  showPicks();
}
/** 초보자 모드: 일치도가 붙은 보기 3개. 고르면 입력창에 들어가고, 고쳐 써도 된다. */
function showPicks() {
  const stage = current.file.stages[current.state?.stage ?? 0];
  $('picks').hidden = !$('easy').checked || !stage || (current.state && current.state.status !== 'talking');
  if ($('picks').hidden) return;
  const fresh = stage.easy.filter((c) => !current.lines.includes(c.text));
  const best = fresh.filter((c) => c.match === 100);
  const list = [best[Math.floor(Math.random() * best.length)], fresh.find((c) => c.match === 50), fresh.find((c) => c.match === 0)]
    .filter(Boolean)
    .map((c) => [Math.random(), c]).sort((a, b) => a[0] - b[0]).map(([, c]) => c);
  $('picks').replaceChildren(el('p', '실제 사건과 일치도가 가장 높은 말을 고르세요'), ...list.map(({ text, match }) => {
    const pick = el('button');
    pick.type = 'button';
    pick.append(el('span', text), el('strong', `${match}%`, match === 100 ? 'best' : ''));
    pick.addEventListener('click', () => {
      $('line').value = text;
      (touch ? $('send') : $('line')).focus(); // 휴대폰에서는 자판이 화면을 가리지 않게
    });
    return pick;
  }));
  $('log').scrollTop = $('log').scrollHeight; // 보기가 나와 줄어든 만큼 마지막 말을 다시 보인다
}

async function dial(desk) {
  mode = 'busy';
  document.exitPointerLock?.();
  keys.clear();
  stick = { x: 0, y: 0 };
  show();
  subtitle('');
  sound.pick();
  await fly(desk.seat, desk.look, 1.1);
  sound.ring();
  subtitle('신호가 갑니다…');
  const { file } = desk;
  await wait(1500);
  await fade(async () => {
    desk.home ??= homes[file.id]();
    current = { file, desk, home: desk.home, lines: [], replies: [], state: null, first: results.length };
    flight.on = false;
    mode = 'call';
    cut();
    setFov(38);
    $('victim').textContent = `${file.victim} (${file.age}) · ${file.job}`;
    $('profile').textContent = file.profile;
    subtitle('');
    current.face = face(portrait(desk.home));
    $('log').replaceChildren();
    $('error').textContent = '';
    $('line').value = '';
    $('line').disabled = $('send').disabled = false;
    updateCall();
    show('call');
    victimSays(file.greeting); // 내가 먼저 말해도 인사가 앞에 오게
  });
  if (!touch || $('picks').hidden) $('line').focus();
}

$('form').addEventListener('submit', async (event) => {
  event.preventDefault();
  if ($('send').disabled) return;
  const call = current;
  const line = $('line').value.trim();
  $('send').disabled = true;
  $('error').textContent = '';
  $('line').value = '';
  $('picks').hidden = true;
  // 내 말은 바로 띄우고, 상대가 듣고 생각하는 동안 기다린다.
  const turn = call.lines.length;
  const mine = chat(players() > 1 ? speaker(turn) : '나', line, cast.agents[(call.first + turn) % players()], { mine: true });
  const thinking = chat(call.file.victim, '…', call.face, { dots: true });
  try {
    const [state] = await Promise.all([api('/api/play', { caseId: call.file.id, lines: [...call.lines, line], replies: call.replies, easy: $('easy').checked }), wait(700 + Math.random() * 600)]);
    if (call !== current || mode !== 'call') return;
    thinking.remove();
    const turnInfo = state.transcript.at(-1);
    const moved = state.stage !== (call.state?.stage ?? 0);
    call.lines.push(line);
    call.replies.push(turnInfo.victim);
    call.state = state;
    const gained = turnInfo.reasons.reduce((sum, r) => sum + r.points, 0);
    if (moved && $('easy').checked) {
      mine.append(el('div', `성공 +${100 / call.file.stages.length}%`, 'hit up'));
      sound.right();
    } else if (gained) {
      mine.append(el('div', `의심 +${gained} ${[...new Set(turnInfo.reasons.map((r) => r.name))].join(', ')}`, 'hit'));
      sound.doubt();
    }
    if (moved && state.status === 'talking') cut();
    updateCall();
    victimSays(turnInfo.victim);
    if (state.status !== 'talking') {
      $('line').disabled = true;
      if (state.status === 'sent') {
        $('log').append(el('p', `송금 성공: 피해자가 ${won(call.file.loss)}을 보냈습니다.`, 'notice'));
        $('log').scrollTop = $('log').scrollHeight;
      }
      call.shot = { pos: new T.Vector3(...call.home.shots[3][0]), look: new T.Vector3(...call.home.shots[3][1]) };
      mode = 'busy';
      await wait(4200);
      sound.hangup();
      await wait(900);
      openReport();
    }
  } catch (error) {
    thinking.remove();
    mine.remove();
    $('line').value = line;
    $('error').textContent = error instanceof TypeError ? '서버에 연결하지 못했습니다. 잠시 뒤 다시 말해 보세요.' : error.message;
  } finally {
    if (mode === 'call') {
      $('send').disabled = false;
      showPicks();
      if (!touch || $('picks').hidden) $('line').focus();
    }
  }
});

$('hangup').addEventListener('click', async () => {
  if (mode !== 'call') return;
  mode = 'busy';
  sound.hangup();
  window.speechSynthesis?.cancel();
  if (!current.lines.length) return backToOffice(); // 한 마디도 안 했으면 통화로 세지 않는다.
  try {
    current.state = await api('/api/play', { caseId: current.file.id, lines: current.lines, hangup: true, easy: $('easy').checked });
    openReport();
  } catch {
    mode = 'call';
    $('error').textContent = '서버에 연결하지 못했습니다. 다시 눌러 주세요.';
  }
});

const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
if (Recognition) {
  const ear = new Recognition();
  ear.lang = 'ko-KR';
  $('mic').hidden = false;
  $('mic').title = '말한 내용을 글자로 바꿉니다. 브라우저에 따라 음성이 브라우저 회사의 서버로 전송됩니다.';
  $('mic').addEventListener('click', () => {
    window.speechSynthesis?.cancel();
    try { ear.start(); } catch { ear.stop(); }
  });
  ear.onstart = () => { $('mic').classList.add('on'); $('mic').textContent = '듣는 중'; };
  ear.onend = () => { $('mic').classList.remove('on'); $('mic').textContent = '마이크'; };
  ear.onresult = (e) => { $('line').value = e.results[0][0].transcript; $('line').focus(); };
  ear.onerror = () => { $('error').textContent = '음성을 알아듣지 못했습니다. 글자로 입력해 주세요.'; };
}

// ───────────── 통화 결과 ─────────────
const ENDINGS = {
  caught: ['실패: 피해자가 알아챘습니다', '의심이 100에 닿아 전화를 끊었습니다. 피해자는 돈을 지켰습니다.'],
  timeout: ['실패: 통화가 끊겼습니다', '용건이 분명하지 않아 피해자가 먼저 끊었습니다. 피해자는 돈을 지켰습니다.'],
  hungup: ['실패: 먼저 전화를 끊었습니다', '피해자가 돈을 보내기 전에 통화를 끝냈습니다.'],
};
function openReport() {
  const { file, state } = current;
  const { report } = state;
  mode = 'report';
  subtitle('');
  const sent = state.status === 'sent';
  const [title, text] = sent
    ? [`성공: 피해자가 ${won(file.loss)}을 보냈습니다`, '실제 피해자도 이 네 단계를 거쳐 돈을 잃습니다. 당신은 통화가 끝나자마자 관리책 몰래 112에 알렸고, 돈은 조직에 넘어가기 전에 묶였습니다.']
    : ENDINGS[state.status];
  const heard = el('ol');
  state.transcript.forEach((t, i) => {
    const item = el('li');
    item.append(el('div', `${players() > 1 ? `${speaker(i)}: ` : ''}“${t.you}”`));
    if (!t.reasons.length) item.append(el('div', '위험 신호 없음', 'soft'));
    for (const r of t.reasons) item.append(el('div', `+${r.points} ${r.name}${r.word ? ` (${r.word})` : ''}`, 'hit'));
    for (const lesson of new Set(t.reasons.map((r) => r.lesson))) item.append(el('div', lesson));
    heard.append(item);
  });
  const facts = el('ol');
  report.stages.forEach((s, i) => {
    const item = el('li');
    item.append(el('div', `${s.name}${i < state.stage ? '' : ' (이번 통화에서는 막힌 단계)'}`, i < state.stage ? 'hit' : 'good'), el('div', s.fact));
    facts.append(item);
  });

  const quiz = el('div', '', 'quiz-list');
  const end = el('div', '', 'quiz');
  report.quiz.forEach((q, n) => {
    const part = el('div', '', 'quiz');
    part.append(el('h3', `${n + 1}. ${q.q}`));
    const options = q.options.map((option, i) => {
      const button = el('button', option, 'option');
      button.type = 'button';
      button.addEventListener('click', () => {
        const right = i === q.answer;
        part.querySelector('p')?.remove();
        if (!right) {
          // 틀리면 해설을 읽고 다시 고를 수 있다.
          button.disabled = true;
          button.classList.add('wrong');
          sound.wrong();
          part.append(el('p', `아쉽습니다. ${q.why} 다시 골라 보세요.`, 'hit'));
          return;
        }
        options.forEach((b) => { b.disabled = true; });
        options[q.answer].classList.add('right');
        sound.right();
        part.append(el('p', `맞았습니다. ${q.why}`, 'good'));
      });
      return button;
    });
    part.append(...options);
    quiz.append(part);
  });
  results.push({ file, sent, face: current.face });
  current.desk.done = true;
  const next = el('button', results.length < files.length ? '사무실로 돌아가기' : '밤이 된다');
  next.type = 'button';
  next.addEventListener('click', () => (results.length < files.length ? backToOffice(true) : ending()), { once: true });
  const stats = el('dl', '', 'stats');
  for (const [name, value] of [['넘은 단계', `${state.stage} / ${file.stages.length}`], ['의심', `${state.suspicion} / 100`], ['내가 한 말', `${state.transcript.length}마디`]]) {
    const cell = el('div');
    cell.append(el('dt', name), el('dd', value));
    stats.append(cell);
  }
  end.append(stats, el('p', sent ? `신고로 되찾은 돈 ${won(file.loss)}` : '의심이 100이 되기 전에 네 단계를 끝내면 피해자가 돈을 보냅니다.', sent ? 'good' : 'hit'), next);

  $('sheet').replaceChildren(
    el('div', `${file.file} · ${file.type}`, 'soft'), el('h1', title), el('p', text), end,
    el('h2', sent ? '이 말을 들었을 때 끊었어야 합니다' : '피해자가 알아챌 수 있었던 말'), heard,
    el('h2', '실제 사건은 이렇게 진행됩니다'), facts, el('p', report.basis, 'soft'),
    el('h2', '복습 문제: 결말에는 영향이 없습니다'), quiz,
  );
  show('report');
  $('report').scrollTop = 0;
  $('sheet').focus({ preventScroll: true });
}

// ───────────── 사무실 복귀와 결말 ─────────────
const BARKS = ['관리책: 할당 못 채우면 오늘 못 잔다.', '관리책: 여권 돌려받고 싶으면 전화 돌려.', '관리책: 옆자리랑 말 섞지 마.'];
let barkAt = 6;
function refreshOffice() {
  office.desks.forEach((d) => d.desk.draw(d.done ? (results.find((r) => r.file === d.file)?.sent ? '송금 완료' : '피해자가 전화를 끊음') : undefined));
  office.drawBoard(files.map((f) => [f.type, ((r) => (r ? (r.sent ? '송금' : '끊김') : '대기'))(results.find((r) => r.file === f))]), files.length - results.length);
  office.setGuard(results.length === files.length - 1);
  $('goal').textContent = `남은 사건 ${files.length - results.length}건 · 성공 ${results.filter((r) => r.sent).length}건`;
}
async function backToOffice(finished = false) {
  mode = 'busy';
  await fade(() => {
    subtitle('');
    office.settle();
    $('blood').hidden = true;
    window.speechSynthesis?.cancel();
    if (current) {
      me.pos.copy(current.desk.stand).setY(1.62);
      me.pos.z += 0.75;
      me.yaw = 0;
      me.pitch = -0.08;
    }
    current = null;
    setFov(68);
    refreshOffice();
    show('hud');
    mode = 'walk';
  });
  if (finished && results.at(-1).sent) {
    subtitle('관리책: 한 건 했네. 계속 이렇게만 해.', 6);
    barkAt = clock + 16;
  } else if (finished) {
    subtitle(results.filter((r) => !r.sent).length === 2 ? '관리책: 두 번째다. 한 번 더 끊기면 너는 여기서 못 나가.' : '관리책: 끊겼어? 세 번 끊긴 놈이 어떻게 됐는지 못 들었나 보네.', 6);
    barkAt = clock + 16;
  }
}

// ───────────── 결말 ─────────────
// 돈을 받아 낸 사건 수로 결말이 갈린다. 초보자와 일반 모드가 같다. 주인공은 돈을 받을 때마다 몰래 112에 알린다.
const PURGE_CHANCE = 0.5; // 한 번 귀국한 뒤 다시 세 건을 성공하면 증거인멸로 끝날 확률
const RECAPTURE_CHANCE = 0.5; // 두 건을 성공했을 때 붙잡혀 돌아올 확률
// 브라우저에만 남긴다. 저장할 수 없으면 매번 처음으로 본다.
const store = {
  get(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* 저장 안 함 */ } },
};
const memory = {
  get cleared() { return store.get('cleared') === 1; },
  clear() { store.set('cleared', 1); },
};
const cutTo = (name, seconds) => setFov(set.cut(name, seconds));
async function say(text, ms) {
  subtitle(text);
  await wait(ms);
}
/** 화면 유리에 튄 피 */
function splatter(amount) {
  if (!$('gore').checked) return;
  const canvas = $('blood');
  if (canvas.hidden) {
    canvas.hidden = false;
    [canvas.width, canvas.height] = [innerWidth, innerHeight];
  }
  const c = canvas.getContext('2d');
  const size = Math.max(innerWidth, innerHeight);
  const drips = [];
  const blot = (x, y, r) => {
    c.fillStyle = `rgba(${95 + Math.random() * 35}, ${Math.random() * 8}, 4, ${0.72 + Math.random() * 0.2})`;
    c.beginPath();
    for (let i = 0; i <= 18; i++) {
      const edge = r * (0.72 + Math.random() * 0.4);
      c.lineTo(x + Math.cos((i / 18) * Math.PI * 2) * edge, y + Math.sin((i / 18) * Math.PI * 2) * edge);
    }
    c.fill();
  };
  // 가운데는 비워 장면이 보이게 하고 가장자리로 갈수록 많이 튄다.
  for (let i = 0; i < 26 * amount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const far = 0.3 + Math.random() * 0.3;
    const [x, y] = [innerWidth / 2 + Math.cos(angle) * innerWidth * far, innerHeight / 2 + Math.sin(angle) * innerHeight * far];
    const r = size * (0.004 + Math.random() ** 3 * 0.045);
    blot(x, y, r);
    for (let k = 0; k < 5; k++) blot(x + Math.cos(angle) * r * (1.3 + k * 0.5), y + Math.sin(angle) * r * (1.3 + k * 0.5), r * (0.28 - k * 0.045));
    if (r > size * 0.013) drips.push({ x, y, w: r * 0.16, left: size * (0.05 + Math.random() * 0.16) });
  }
  const run = () => {
    if (canvas.hidden) return;
    for (const d of drips) {
      if (d.left <= 0) continue;
      const step = calm ? d.left : 0.5 + d.w * 0.12;
      c.fillStyle = 'rgba(88, 3, 3, .8)';
      c.beginPath();
      c.arc(d.x, d.y, d.w * (0.6 + 0.4 * Math.min(1, d.left / 60)), 0, 7);
      c.fill();
      d.y += step;
      d.left -= step;
    }
    if (drips.some((d) => d.left > 0)) requestAnimationFrame(run);
  };
  run();
}
async function shootAll(count) {
  cutTo('lens', 3);
  set.aim();
  await wait(1300);
  for (let i = 0; i < count; i++) {
    set.fire();
    sound.shot();
    splatter(i ? 0.35 : 1);
    await wait(i ? 900 : 1700);
    if (!i) cutTo('after', 7);
  }
  await wait(4200);
}

/** 조작을 멈추고 장면을 시작한다. */
function freeze() {
  mode = 'busy';
  leaving = inReach = false;
  document.exitPointerLock?.();
  keys.clear();
  stick = { x: 0, y: 0 };
  show();
}
/** look을 본 채 옆으로 쓰러진다. */
function collapse(eye, look) {
  const falling = fly(new T.Vector3(eye.x - 0.1, 0.16, eye.z - 0.25), new T.Vector3(look.x, 0.5, look.z), 0.75);
  flight.q1.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), 1.25));
  return falling;
}
// 관리책을 때린다. 처음에는 경비에게 맞고 자리로 돌아오고, 두 번째는 숨은 결말이다.
async function punch() {
  freeze();
  subtitle('');
  blows += 1;
  const last = blows > 1;
  const { eye, face: jaw, floor, guard } = office.startFight(me.pos);
  await fly(eye, jaw, 0.35);
  office.jab();
  await wait(160);
  office.knock(last);
  sound.thud();
  await wait(last ? 1500 : 700);
  if (last) {
    await fly(eye, floor, 0.6);
    await say('상담원: 열쇠. 열쇠 어디 있어.', 2600);
    office.callGuard(guard, true);
    await say('경비: ឈប់! (멈춰!)', 700);
    await fly(eye, guard, 0.45);
    await wait(500);
    subtitle('');
    office.guardFire();
    sound.shot();
    splatter(1.3);
    await collapse(eye, guard);
    await wait(2600);
    return finish('assault');
  }
  await say('관리책: …지금 나 친 거야?', 1900);
  office.callGuard(guard, false);
  subtitle('');
  await fly(eye, guard, 0.4);
  for (let i = 0; i < 2; i++) {
    office.strike();
    await wait(420);
    sound.thud();
    splatter(i ? 0.15 : 0.3);
    if (!i) await collapse(eye, guard);
    await wait(500);
  }
  await say('관리책: 손은 놔둬. 전화는 걸어야 하니까.', 3000);
  me.pos.set(0, 1.62, 4.3);
  me.yaw = me.pitch = 0;
  await backToOffice();
  subtitle('관리책: 한 번만 더 손대 봐. 그때는 이걸로 안 끝나.', 6);
  barkAt = clock + 16;
}

// 숨은 결말: 문으로 나가려 하면 그 자리에서 쏜다.
async function leave() {
  freeze();
  const eye = me.pos.clone();
  office.setTrap(new T.Vector3(eye.x - 0.05, 0, eye.z - 1.9));
  flight.on = true; // 돌아보기 전까지 시선을 붙잡아 둔다.
  Object.assign(flight, { t: 1, seconds: 1, p0: eye, p1: eye, q0: camera.quaternion.clone(), q1: camera.quaternion.clone() });
  sound.pick();
  await say('관리책: 어디 가.', 1300);
  await fly(eye, new T.Vector3(eye.x, 1.5, eye.z - 1.9), 0.5);
  await wait(450);
  subtitle('');
  office.fire();
  sound.shot();
  splatter(1.3);
  await collapse(eye, new T.Vector3(eye.x, 0, eye.z - 1.9));
  await wait(2600);
  await finish('door');
}

const ENDINGS_BY_TIPS = {
  // 0건: 처형
  async execute() {
    await enter(() => makeYard(players(), { gore: $('gore').checked }), 'wide', 7, '경비: ដើរ! (걸어!)');
    await say('관리책: 세 번 걸어서 세 번 다 끊겼네. 너한테 들어간 돈이 얼만 줄 알아?', 4200);
    cutTo('face', 6);
    await say('상담원: 한 번만요. 한 번만 더 걸게요. 제발요.', 3400);
    cutTo('wide', 9);
    await say('관리책: 사람은 또 구하면 돼. 처리해.', 2600);
    subtitle('');
    await shootAll(players());
  },
  // 1건: 다른 조직으로 팔려 감
  async sold() {
    await enter(() => makeYard(players()), 'wide', 8, '경비: ដើរ! (걸어!)');
    await say('관리책: 누가 밖에 말을 흘렸다더군. 한 건은 경찰이 벌써 알아.', 4200);
    cutTo('face', 6);
    await say('상담원: 저 아니에요. 진짜 아니에요.', 3000);
    cutTo('wide', 9);
    await say('관리책: 누군지 가리기도 귀찮다. 통째로 다른 데 넘겨. 값은 받았으니까.', 4200);
    await fade(() => { subtitle(''); set.leave(); cutTo('van', 7); });
    await say('관리책: 거기는 여기보다 더해.', 5200);
  },
  // 2건, 절반의 확률로: 붙잡혀 돌아옴. 시작은 탈출과 같다.
  async recaptured() {
    await enter(() => makeRoad({ chase: true }), 'far', 9, '문자 메시지: 제보 확인했습니다. 오늘 밤 나올 수 있습니까?');
    sound.siren(0.35);
    subtitle('');
    await wait(2600);
    await say('상담원: 뒤돌아보지 말자. 뒤돌아보지 말자.', 4600);
    set.call();
    cutTo('call', 9);
    sound.ring();
    await say('상담원: 대사관이죠? 제발, 제발 받아 주세요.', 3000);
    sound.hangup();
    await say('안내 음성: 신호가 약해 연결되지 않았습니다. 다시 걸어 주십시오.', 3600);
    set.chase();
    sound.brake();
    cutTo('lights', 7);
    await say('상담원: …안 돼.', 2300);
    set.seize();
    await say('경비: ឈប់! (멈춰!)', 2400);
    set.drag();
    await say('상담원: 놔요! 저 한국 사람이에요! 누구 없어요!', 2800);
    await enter(() => makeYard(1, { beat: true }), 'wide', 8, '');
    await say('관리책: 대사관? 거기서 너 하나 데리러 여기까지 올 줄 알았어?', 4000);
    subtitle('');
    for (let i = 0; i < 3; i++) {
      if (i === 2) cutTo('ground', 8);
      set.strike();
      await wait(420);
      sound.thud();
      splatter(i ? 0.12 : 0.22);
      await wait(i === 2 ? 1500 : 900);
    }
    await say('관리책: 얼굴은 놔둬. 내일도 전화는 받아야지.', 3800);
    subtitle('');
    await wait(1200);
  },
  // 2건, 나머지: 혼자 탈출
  async escape() {
    await enter(() => makeRoad(), 'far', 9, '문자 메시지: 제보 확인했습니다. 오늘 밤 나올 수 있습니까?');
    sound.siren(0.35);
    subtitle('');
    await wait(2600);
    await say('상담원: 뒤돌아보지 말자. 뒤돌아보지 말자.', 4200);
    cutTo('near', 6);
    await wait(2400);
    await say('상담원: …같이 나오자고 했는데.', 4200);
  },
  // 3건, 첫 달성: 구출과 귀국
  async rescue() {
    await enter(() => makeYard(players(), { raid: true }), 'wide', 8, '경찰: 문 열어! 경찰이다!');
    sound.siren(1);
    await say('경찰: 무기 버려! 전원 그대로 있어!', 4000);
    await say('경찰: 제보하신 분이 누구십니까? 이제 괜찮습니다.', 4200);
    await enter(() => makeAirport(players()), 'hall', 8, '');
    await say('안내 방송: 대한민국 인천국제공항에 도착하신 것을 환영합니다.', 4600);
    cutTo('close', 7);
    await say('경찰: 조사는 받으셔야 합니다. 그래도 먼저 인사부터 하세요.', 4400);
    await say('어머니: 살아 있었구나. 살아 있었어.', 4200);
    memory.clear();
  },
  // 3건, 두 번째부터 확률로: 증거인멸
  async purge() {
    const count = 4; // 숙소에 있던 사람 모두
    await enter(() => makeYard(count, { gore: $('gore').checked }), 'wide', 7, '경비: ប៉ូលិស! (경찰이다!)');
    set.siren(0.6);
    sound.siren(0.5);
    await say('관리책: 누가 불렀는지는 됐어. 증거 남기지 마.', 3600);
    cutTo('face', 6);
    await say('상담원: 경찰이 왔어요. 조금만, 조금만 버티면…', 3400);
    cutTo('wide', 9);
    await say('관리책: 사람도 증거야. 전부 처리해.', 2600);
    subtitle('');
    await shootAll(count);
    set.siren(1.4);
    await wait(1800);
  },
};
const EPILOGUE = {
  execute: ['처형', '상담원은 집으로 돌아가지 못했다.', '빈자리는 다음 날 새 구인 글로 채워졌다.'],
  sold: ['팔려 간 사람', '제보는 한 건뿐이었다. 단지의 위치는 끝내 밝혀지지 않았다.', '상담원은 이름도 모르는 다른 조직에서 다시 전화기를 들었다.'],
  escape: ['혼자 넘은 담장', '상담원은 밤새 걸어 대사관 문을 두드렸다.', '남은 동료들의 소식은 아직 모른다.'],
  recaptured: ['다시 닫힌 문', '전화는 끝내 연결되지 않았고, 담장 밖의 시간은 삼십 분이 전부였다.', '상담원은 이튿날 아침 같은 자리에서 다시 전화기를 들었다.'],
  rescue: ['귀국', '세 건의 제보가 단지의 위치를 알렸다.', '상담원은 살아서 대한민국으로 돌아왔고, 조사에서 아는 것을 모두 말했다.'],
  door: ['문 앞', '문은 처음부터 잠겨 있지 않았다.', '나가려던 사람은 있었지만, 나간 사람은 없었다.'],
  assault: ['두 번째 주먹', '관리책은 이틀 뒤에 다시 출근했다.', '빈자리에는 다음 사람이 앉았고, 벽에는 새 경고문이 붙었다.'],
  purge: ['증거인멸', '제보는 모두 사실이었다.', '경찰은 조금 늦었고, 제보한 사람은 남아 있지 않았다.'],
};
const foundEndings = () => Object.keys(EPILOGUE).filter((name) => store.get('endings')?.includes?.(name));
/** 시작 화면: 지금까지 본 결말. 못 본 것은 이름을 숨긴다. */
function showFound() {
  const found = foundEndings();
  $('found').hidden = !found.length;
  $('found').textContent = `본 결말 ${found.length}/${Object.keys(EPILOGUE).length}: ${found.map((name) => EPILOGUE[name][0]).join(', ')}`;
}
function pickEnding() {
  const tips = results.filter((r) => r.sent).length;
  if (tips === 2) return Math.random() < RECAPTURE_CHANCE ? 'recaptured' : 'escape';
  if (tips < 2) return ['execute', 'sold'][tips];
  return memory.cleared && Math.random() < PURGE_CHANCE ? 'purge' : 'rescue';
}
async function enter(make, shot, seconds, line) {
  await fade(async () => {
    current = null;
    flight.on = false;
    show();
    subtitle(line);
    if (line) await wait(1700);
    set = make();
    cutTo(shot, seconds);
  });
}
async function ending() {
  mode = 'busy';
  const name = pickEnding();
  await ENDINGS_BY_TIPS[name]();
  await finish(name);
}
async function finish(name) {
  await fade(() => {
    set = null;
    flight.on = false;
    office.settle();
    subtitle('');
    $('blood').hidden = true;
    rollCredits(name);
  });
}

let rolling = false; // 크레딧이 저절로 올라가는 중
let rolled = 0;
function rollCredits(name) {
  mode = 'credits';
  store.set('endings', [...new Set([...foundEndings(), name])]);
  const saved = results.reduce((sum, r) => sum + (r.sent ? r.file.loss : 0), 0);
  const total = files.reduce((sum, f) => sum + f.loss, 0);
  const block = (...parts) => { const node = el('div', '', 'block'); node.append(...parts); return node; };
  const person = (picture, role, name) => { const node = el('div', '', 'cast'); node.append(copy(picture), el('span', role, 'role'), el('span', name)); return node; };
  const tel = (number) => Object.assign(el('a', number), { href: `tel:${number.replaceAll('-', '')}` });
  const help = el('p');
  help.append('돈을 보냈다면 바로 ', tel('112'), '나 송금한 은행에 지급정지를 요청하세요. 피해 상담은 금융감독원 ', tel('1332'), '에서 받습니다.');
  const abroad = el('p');
  abroad.append('해외에서 갇히거나 위험에 처했다면 외교부 영사콜센터 ', tel('+82-2-3210-0404'), '로 연락하세요.');
  const again = el('button', '처음부터 다시 하기');
  again.type = 'button';
  again.addEventListener('click', restart, { once: true });
  const home = el('button', '시작 화면으로 (모드·인원 바꾸기)', 'plain');
  home.type = 'button';
  home.addEventListener('click', toMenu, { once: true });

  $('roll').replaceChildren(
    block(el('p', EPILOGUE[name][1]), el('p', EPILOGUE[name][2])),
    block(el('h1', '그 말, 어디서 들었는데'), el('p', `${['door', 'assault'].includes(name) ? '숨은 결말' : '결말'}: ${EPILOGUE[name][0]}`), el('p', `지금까지 본 결말 ${foundEndings().length}/${Object.keys(EPILOGUE).length}`, 'soft')),
    block(el('h2', '콜센터'),
      ...cast.agents.slice(0, players()).map((picture, i) => person(picture, '상담원', players() > 1 ? `${i + 1}번, 한국인` : '나, 한국인')),
      person(cast['관리책'], '관리책', '한국인'), person(cast['경비'], '경비', '캄보디아인')),
    ...(results.length ? [block(el('h2', '전화를 받은 사람들'), ...results.map((r) => person(r.face, r.file.victim, `${r.file.type}, ${r.sent ? `${won(r.file.loss)} 송금` : '알아채고 끊음'}`))),
    block(el('h2', '신고로 되찾은 돈'), el('p', `${won(saved)} / ${won(total)}`, 'saved'), el('p', '돈을 받아 낸 사건 수에 따라 결말이 달라집니다.'))] : []),
    block(el('h2', '이 이야기는 꾸며 냈지만'), el('p', '“해외 고수익 상담직”에 속아 갇히는 일은 실제로 일어납니다. 2025년 1월부터 9월까지 캄보디아 대사관에 접수된 한국인 취업사기·감금 피해 신고는 386건입니다.'),
      el('p', '이런 범죄단지는 여러 나라 사람이 얽힌 국제 조직이 운영하며, 현지인도 피해를 입습니다.')),
    block(el('h2', '살아서 나와도'), el('p', '전화를 건 상담원도, 현금을 받아 온 수거책도 전기통신금융사기로 처벌받습니다. 법정형은 1년 이상의 징역 또는 범죄수익의 3배 이상 5배 이하 벌금입니다.')),
    block(el('h2', '이런 전화를 받았다면'), el('p', '끊고, 다른 전화기로, 직접 찾은 번호에 확인합니다.'), help, abroad),
    block(el('h2', '자료'), el('p', '금융감독원 소비자경보, 외교부 국정감사 보고, 언론 보도'), el('p', '등장인물은 모두 가상의 인물입니다.')),
    block(el('h2', '3D'), el('p', 'Three.js')),
    block(again, home),
  );
  show('credits');
  sound.credits();
  $('credits').scrollTop = rolled = 0;
  rolling = !calm;
  $('credits').focus({ preventScroll: true });
}
for (const type of ['wheel', 'pointerdown', 'keydown']) $('credits').addEventListener(type, () => { rolling = false; });
$('skip').addEventListener('click', () => {
  rolling = false;
  $('credits').scrollTop = $('credits').scrollHeight;
});

function reset() {
  results = [];
  blows = 0;
  office.desks.forEach((d) => { d.done = false; });
  me.pos.set(0, 1.62, 4.3);
}
/** 피해자를 AI가 맡고 있을 때만 안내를 보인다. */
async function showAi() {
  $('ai').hidden = !(await api('/api/health')).ai;
}
function toMenu() {
  reset();
  showAi().catch(() => {}); // 연결이 끊겼으면 앞서 보이던 안내를 그대로 둔다.
  return fade(() => {
    me.yaw = me.pitch = 0;
    setFov(68);
    refreshOffice();
    showFound();
    show('menu');
    mode = 'menu';
    $('start').focus({ preventScroll: true });
  });
}
function restart() {
  reset();
  backToOffice().then(() => { me.yaw = 0; });
}

// 고른 설정은 다음에 열 때도 그대로 둔다.
const SETTINGS = ['normal', 'easy', 'voice', 'sfx', 'gore'];
function loadSettings() {
  const saved = store.get('settings') ?? {};
  for (const id of SETTINGS) if (typeof saved[id] === 'boolean') $(id).checked = saved[id];
  if ([...$('players').options].some((o) => o.value === saved.players)) $('players').value = saved.players;
  setMuted(!$('sfx').checked);
}
$('menu').addEventListener('change', () => store.set('settings', { players: $('players').value, ...Object.fromEntries(SETTINGS.map((id) => [id, $(id).checked])) }));

$('start').addEventListener('click', () => {
  wake();
  me.pos.set(0, 1.62, 4.3);
  backToOffice();
});
$('sfx').addEventListener('change', () => setMuted(!$('sfx').checked));

// ───────────── 매 프레임 ─────────────
let clock = 0;
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  clock += dt;

  if (current?.shot) {
    const { home, state, shot } = current;
    const k = Math.min(1, dt * 4);
    aim.sx += (aim.x - aim.sx) * k;
    aim.sy += (aim.y - aim.sy) * k;
    camera.position.copy(shot.pos);
    if (!calm) camera.position.add(new T.Vector3(Math.sin(clock * 0.6) * 0.008, Math.sin(clock * 0.9) * 0.006, 0));
    camera.lookAt(shot.look);
    camera.rotateY(-aim.sx * 0.22);
    camera.rotateX(-aim.sy * 0.08);
    const doubt = state?.transcript.at(-1)?.led ? 0.1 : (state?.suspicion ?? 0) / 100; // 속아 넘어가는 중이면 겁먹은 얼굴
    home.person.animate(clock, dt, { doubt, fear: state?.stage ? Math.max(0, 0.95 - doubt * 1.15) : 0, talking: clock < talkingUntil });
    home.update?.(clock);
    renderer.render(home.scene, camera);
    return;
  }

  if (mode === 'credits') {
    if (rolling) $('credits').scrollTop = rolled += dt * 58;
    return;
  }
  if (set) {
    set.update(clock, dt, camera, calm);
    renderer.render(set.scene, camera);
    return;
  }

  office.update(clock, dt);
  if (flight.on) {
    flight.t = Math.min(1, flight.t + dt / flight.seconds);
    const e = flight.t * flight.t * (3 - 2 * flight.t);
    camera.position.lerpVectors(flight.p0, flight.p1, e);
    camera.quaternion.slerpQuaternions(flight.q0, flight.q1, e);
    if (flight.t === 1 && mode !== 'busy') flight.on = false;
  } else if (mode === 'walk') {
    walk(dt);
    if (clock > barkAt && office.boss.position.distanceTo(me.pos) < 2.9) {
      subtitle(BARKS[Math.floor(Math.random() * BARKS.length)], 4);
      barkAt = clock + 16;
    }
  } else if (mode === 'menu') {
    camera.position.set(Math.sin(clock * 0.12) * 0.9 - 0.4, 1.55, 4.2);
    camera.lookAt(-1.4 + Math.sin(clock * 0.09) * 0.6, 1.15, -1);
  }
  office.fist.position.copy(camera.position);
  office.fist.quaternion.copy(camera.quaternion);
  renderer.render(office.scene, camera);
}

try {
  files = await api('/api/cases');
  cast.agents = AGENTS.map((look) => face(portrait(studio(look))));
  cast['관리책'] = face(portrait(studio(BOSS)));
  cast['경비'] = face(portrait(studio(GUARD)));
  cast['경찰'] = face(portrait(studio(OFFICERS[1])));
  cast['어머니'] = face(portrait(studio(MOTHER)));
  office = makeOffice(files);
  refreshOffice();
  loadSettings();
  showFound();
  await showAi();
  $('start').disabled = false;
  $('start').textContent = '콜센터로 들어가기';
  requestAnimationFrame(frame);
} catch (error) {
  console.error(error);
  $('start').textContent = '불러오지 못했습니다. 새로고침해 주세요.';
}
