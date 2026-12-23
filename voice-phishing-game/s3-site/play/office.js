// 불법 콜센터 사무실
import { T, ball, box, canvasPlane, cyl, glow, grime, group, limb, makePerson, mat, plane, write } from './kit.js';
import { swingAt } from './ending.js';
import { AGENTS, BOSS, CLERKS, GUARD } from './looks.js';

const W = 13;
const D = 11;
const H = 2.9;

const paper = (w, h, lines, { bg = '#ddd6c4', color = '#2b2b2b', title } = {}) =>
  canvasPlane(w, h, (c, cw, ch) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, cw, ch);
    c.fillStyle = 'rgba(90,60,20,.12)';
    c.fillRect(0, ch * 0.86, cw, ch * 0.14);
    if (title) write(c, title, cw / 2, ch * 0.16, cw * 0.1, '#9c2219', 800, 'center');
    lines.forEach((line, i) => write(c, line, cw / 2, ch * (title ? 0.36 : 0.2) + i * cw * 0.115, cw * 0.075, color, 700, 'center'));
  });

function chair(x, z, turn) {
  const dark = mat('#1c1d20', { roughness: 0.7 });
  return group(
    [box(0.46, 0.07, 0.46, dark, 0, 0.45, 0, 0.02), box(0.42, 0.5, 0.06, dark, 0, 0.8, -0.22, 0.02), cyl(0.025, 0.025, 0.38, '#54565a', 0, 0.24, 0), cyl(0.26, 0.28, 0.03, '#2a2b2e', 0, 0.05, 0, 5)],
    x, 0, z, turn,
  );
}

function phoneSet(x, z) {
  const base = box(0.17, 0.045, 0.2, '#23262b', 0, 0.022, 0);
  base.rotation.x = 0.12;
  const receiver = box(0.045, 0.035, 0.2, mat('#121316', { roughness: 0.35 }), -0.055, 0.062, 0, 0.012);
  const keys = group([]);
  for (let i = 0; i < 12; i++) keys.add(box(0.016, 0.008, 0.016, '#8f9294', 0.01 + (i % 3) * 0.025, 0.05, -0.02 + Math.floor(i / 3) * 0.024));
  const led = ball(0.006, glow('#ff3d2e', 2.2), 0.06, 0.055, -0.07);
  const g = group([base, receiver, keys, led], x, 0.755, z);
  g.led = led;
  return g;
}

function monitor(draw) {
  const screen = canvasPlane(0.54, 0.32, draw, { lit: true, px: 768 });
  screen.position.set(0, 0.29, 0.021);
  return { screen, body: group([box(0.58, 0.36, 0.035, mat('#101114', { roughness: 0.4 }), 0, 0.29, 0), screen, box(0.05, 0.14, 0.04, '#15161a', 0, 0.08, -0.02), box(0.22, 0.014, 0.16, '#15161a', 0, 0.007, 0)]) };
}

/** 칸막이 책상. 앉는 사람은 +z 쪽에서 -z를 본다. */
function booth(x, z, draw, turn = 0) {
  const wood = mat('#5a5046', { roughness: 0.75 });
  const felt = mat('#3a4148', { roughness: 1 });
  const { body, screen } = monitor(draw);
  body.position.set(-0.05, 0.75, -0.2);
  const phone = phoneSet(0.5, 0.08);
  const lampHead = cyl(0.03, 0.075, 0.1, mat('#2c4a3f', { roughness: 0.4 }), -0.55, 1.17, 0.02);
  lampHead.rotation.x = 0.3;
  const bulb = ball(0.028, glow('#ffd9a0', 3), -0.55, 1.125, 0.03);
  const parts = [
    box(1.6, 0.035, 0.75, wood, 0, 0.735, 0), box(0.04, 0.72, 0.7, wood, -0.76, 0.36, 0), box(0.04, 0.72, 0.7, wood, 0.76, 0.36, 0),
    box(1.64, 0.62, 0.035, felt, 0, 1.06, -0.4), box(0.035, 0.62, 0.72, felt, -0.81, 1.06, -0.04), box(0.035, 0.62, 0.72, felt, 0.81, 1.06, -0.04),
    body, phone, box(0.42, 0.018, 0.14, '#1b1c20', -0.05, 0.762, 0.14), limb([-0.62, 0.76, -0.2], [-0.62, 1.15, -0.1], 0.008, '#22332d'), limb([-0.62, 1.15, -0.1], [-0.55, 1.2, 0.01], 0.008, '#22332d'), lampHead, bulb,
    cyl(0.05, 0.04, 0.02, '#73767a', 0.33, 0.762, 0.24), cyl(0.045, 0.036, 0.11, '#c7bfae', -0.42, 0.81, 0.2),
  ];
  for (let i = 0; i < 4; i++) {
    const cig = limb([0.33 + Math.cos(i * 1.7) * 0.02, 0.775, 0.24 + Math.sin(i * 1.7) * 0.02], [0.33 + Math.cos(i * 1.7) * 0.05, 0.785, 0.24 + Math.sin(i * 1.7) * 0.05], 0.004, '#d8c8a8');
    parts.push(cig);
    const phoneLying = box(0.07, 0.01, 0.145, '#111215', 0.24 + i * 0.085, 0.76, -0.2 + (i % 2) * 0.03);
    phoneLying.rotation.y = i * 0.3 - 0.4;
    parts.push(phoneLying);
  }
  const notes = [paper(0.19, 0.25, ['이름 부르지 말 것', '통화 끝나면', '번호 폐기'], { title: '수칙' }), paper(0.2, 0.14, ['오늘 밤 12시까지'], { bg: '#c9b04c' })];
  notes[0].position.set(0.5, 1.15, -0.379);
  notes[1].position.set(-0.55, 1.28, -0.379);
  parts.push(...notes);
  const g = group(parts, x, 0, z, turn);
  Object.assign(g, { screen, phone });
  return g;
}

export function makeOffice(files) {
  const scene = new T.Scene();
  scene.background = new T.Color('#0a0c0f');
  scene.fog = new T.Fog('#12151a', 5, 17);
  const add = (...parts) => scene.add(...parts);

  // 방
  const wall = grime('#666a62', { repeat: [3, 1], spots: 1500, dark: 0.16 });
  const floor = plane(W, D, grime('#4a4c4c', { repeat: [3, 3], lines: 6, dark: 0.2, roughness: 0.55 }), 0, 0, 0);
  floor.rotation.x = -Math.PI / 2;
  const ceiling = plane(W, D, grime('#5d5f5c', { repeat: [4, 4], lines: 4, dark: 0.12 }), 0, H, 0);
  ceiling.rotation.x = Math.PI / 2;
  add(floor, ceiling);
  for (const [w, x, z, turn] of [[W, 0, -D / 2, 0], [W, 0, D / 2, Math.PI], [D, -W / 2, 0, Math.PI / 2], [D, W / 2, 0, -Math.PI / 2]]) {
    const side = plane(w, H, wall, x, H / 2, z);
    side.rotation.y = turn;
    const skirt = box(w, 0.12, 0.03, '#25282a', x, 0.06, z);
    skirt.rotation.y = turn;
    add(side, skirt);
  }

  // 형광등: 하나는 깜빡인다
  const tubes = [];
  for (const [x, z] of [[-3.6, 1.2], [3.6, 1.2], [0, -2.4]]) {
    const tube = mat('#dfeee6', { emissive: '#d3efe2', emissiveIntensity: 2.4, name: `tube${x}` });
    const lamp = new T.PointLight('#cfe8dc', 13, 9, 1.7);
    lamp.position.set(x, H - 0.35, z);
    add(box(1.5, 0.05, 0.3, '#878a86', x, H - 0.04, z), box(1.35, 0.03, 0.05, tube, x, H - 0.08, z - 0.07), box(1.35, 0.03, 0.05, tube, x, H - 0.08, z + 0.07), lamp);
    tubes.push({ tube, lamp });
  }
  add(new T.HemisphereLight('#8ea3b0', '#2c241d', 0.55));
  const street = new T.SpotLight('#ff9a4a', 60, 14, 0.62, 0.7, 1.6);
  street.position.set(W / 2 + 2.5, 3.6, -0.6);
  street.target.position.set(-1, 0, 0.8);
  add(street, street.target);
  const key = new T.SpotLight('#e2f3ea', 34, 12, 1.05, 0.6, 1.6);
  key.position.set(0.6, H - 0.12, 3);
  key.target.position.set(0, 0, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0006;
  add(key, key.target);

  // 신문지로 가린 창문
  for (const z of [-2.6, 0.9]) {
    const news = canvasPlane(1.9, 1.25, (c, w, h) => {
      c.fillStyle = '#d9853a';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 8; i++) {
        c.save();
        c.translate((i % 4) * w * 0.25 + w * 0.125, h * (i < 4 ? 0.26 : 0.75));
        c.rotate((Math.random() - 0.5) * 0.12);
        c.fillStyle = ['#a99f86', '#b7ad94', '#9d937c'][i % 3];
        c.fillRect(-w * 0.13, -h * 0.25, w * 0.255, h * 0.49);
        c.fillStyle = 'rgba(30,30,30,.55)';
        for (let k = 0; k < 13; k++) c.fillRect(-w * 0.11, -h * 0.2 + k * h * 0.032, w * (0.12 + Math.random() * 0.09), 3);
        c.restore();
      }
    }, { px: 768 });
    news.material.emissive = new T.Color('#c06a2a');
    news.material.emissiveMap = news.material.map;
    news.material.emissiveIntensity = 0.35;
    news.position.set(W / 2 - 0.02, 1.7, z);
    news.rotation.y = -Math.PI / 2;
    add(news);
    for (let i = 0; i < 7; i++) add(cyl(0.012, 0.012, 1.3, '#1d1f21', W / 2 - 0.09, 1.7, z - 0.9 + i * 0.3, 8));
  }

  // 통화 자리 3개
  const colliders = [];
  const desks = files.map((file, i) => {
    const x = (i - 1) * 3.8;
    const desk = booth(x, 0.5, () => {});
    const light = new T.PointLight('#ffc98a', 2.2, 2.6, 1.8);
    light.position.set(x - 0.5, 1.1, 0.62);
    add(desk, chair(x + 0.25, 1.55, Math.PI + 0.35 * (i - 1)), light);
    colliders.push([x - 0.85, x + 0.85, 0.05, 0.92], [x, x + 0.5, 1.3, 1.8]);
    desk.draw = (result) => desk.screen.redraw((c, w, h) => {
      c.fillStyle = '#0c1a20';
      c.fillRect(0, 0, w, h);
      c.fillStyle = result ? '#6b2520' : '#1f4a56';
      c.fillRect(0, 0, w, h * 0.17);
      write(c, file.file, w * 0.04, h * 0.088, h * 0.09, '#e9f2f0', 800);
      write(c, result ? '통화 종료' : '대기 중', w * 0.96, h * 0.088, h * 0.07, '#e9f2f0', 600, 'right');
      write(c, file.type, w * 0.04, h * 0.31, h * 0.098, '#f0d9a0', 800);
      write(c, `${file.victim} · ${file.age}세`, w * 0.04, h * 0.48, h * 0.085, '#dce8e6');
      write(c, file.job, w * 0.04, h * 0.61, h * 0.065, '#9fb6b6', 500);
      write(c, file.level, w * 0.04, h * 0.77, h * 0.075, '#ff9c80');
      write(c, result ?? `가정 피해액 ${file.loss.toLocaleString('ko-KR')}만 원`, w * 0.04, h * 0.9, h * 0.068, '#dce8e6', 600);
    });
    desk.draw();
    return { file, desk, stand: new T.Vector3(x + 0.05, 1.58, 1.65), seat: new T.Vector3(x + 0.05, 1.22, 1.02), look: new T.Vector3(x, 0.98, 0.1) };
  });

  // 다른 상담원 자리
  const clerks = [];
  CLERKS.forEach((look, i) => {
    const x = i ? 3.4 : -3.4;
    const desk = booth(x, -2.3, (c, w, h) => {
      c.fillStyle = '#0d1512';
      c.fillRect(0, 0, w, h);
      for (let k = 0; k < 10; k++) write(c, `발신 ${String(k + 1).padStart(2, '0')}   ${k % 3 ? '부재중' : '통화 거부'}`, w * 0.05, h * (0.1 + k * 0.09), h * 0.055, k % 3 ? '#4f7f68' : '#a85a48', 500);
    }, Math.PI);
    const p = makePerson({ ...look, pose: 'type' });
    p.position.set(x, 0.49, -3.02);
    add(desk, chair(x, -3.06, 0), p);
    colliders.push([x - 0.85, x + 0.85, -3.3, -1.88]);
    clerks.push(p);
  });

  // 중계기 선반
  const leds = [];
  const rack = group([box(0.55, 1.9, 1.5, mat('#17191c', { roughness: 0.5, metalness: 0.4 }), 0, 0.95, 0)], -W / 2 + 0.32, 0, -3.9);
  for (let r = 0; r < 7; r++) {
    rack.add(box(0.02, 0.17, 1.4, '#2a2d31', 0.28, 0.3 + r * 0.24, 0));
    for (let k = 0; k < 14; k++) {
      const led = plane(0.022, 0.022, new T.MeshBasicMaterial({ color: '#2dff8a' }), 0.295, 0.33 + r * 0.24, -0.6 + k * 0.092);
      led.rotation.y = Math.PI / 2;
      led.castShadow = false;
      leds.push(led);
      rack.add(led);
      if (k % 3 === 0) rack.add(limb([0.29, 0.26 + r * 0.24, -0.6 + k * 0.092], [0.33, 0.12 + r * 0.2, -0.55 + k * 0.085], 0.006, k % 2 ? '#375a86' : '#8a6a2c'));
    }
  }
  const rackLight = new T.PointLight('#3dff9a', 1.6, 3, 1.8);
  rackLight.position.set(-W / 2 + 1, 1.2, -3.9);
  add(rack, rackLight);
  colliders.push([-W / 2, -W / 2 + 0.75, -4.8, -3]);

  // 관리책 자리와 실적판
  const board = canvasPlane(3.1, 1.35, () => {}, { px: 1024 });
  board.position.set(0.1, 1.72, -D / 2 + 0.06);
  add(box(3.24, 1.48, 0.05, '#7f8385', 0.1, 1.72, -D / 2 + 0.025), board);
  const drawBoard = (rows, left) => board.redraw((c, w, h) => {
    c.fillStyle = '#d5d8d3';
    c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(60,70,80,.08)';
    for (let i = 0; i < 9; i++) c.fillRect(Math.random() * w, Math.random() * h, w * 0.3, 12);
    write(c, '금일 발신 현황', w * 0.04, h * 0.13, h * 0.12, '#20304a', 800);
    write(c, `남은 자리 ${left}`, w * 0.96, h * 0.13, h * 0.1, '#a3271c', 800, 'right');
    rows.forEach(([name, result], i) => {
      write(c, name, w * 0.05, h * (0.38 + i * 0.2), h * 0.095, '#22252a');
      write(c, result, w * 0.95, h * (0.38 + i * 0.2), h * 0.095, { 대기: '#5a6068', 송금: '#1e6b46' }[result] ?? '#a3271c', 800, 'right');
    });
  });
  const bossDesk = group([
    box(1.7, 0.06, 0.8, '#3a2a20', 0, 0.75, 0), box(1.6, 0.72, 0.05, '#33251c', 0, 0.37, 0.3), box(0.05, 0.72, 0.7, '#33251c', -0.78, 0.37, 0), box(0.05, 0.72, 0.7, '#33251c', 0.78, 0.37, 0),
    ...[0, 1, 2].map((i) => box(0.16, 0.025 + i * 0.03, 0.075, '#7f9a7c', 0.35 + i * 0.13, 0.8 + i * 0.013, 0.12)), cyl(0.045, 0.04, 0.09, '#2a2320', -0.5, 0.83, 0.1), box(0.3, 0.02, 0.22, '#191a1d', -0.1, 0.79, 0),
  ], 3.9, 0, -4.4);
  const safe = group([box(0.6, 0.8, 0.55, mat('#2d3a36', { metalness: 0.5, roughness: 0.5 }), 0, 0.4, 0), cyl(0.06, 0.06, 0.04, '#9a9d98', 0.1, 0.5, 0.29)], 5.9, 0, -4.9);
  safe.children[1].rotation.x = Math.PI / 2;
  add(bossDesk, safe);
  colliders.push([3, 4.8, -4.85, -3.95]);

  // 벽보, 잡동사니
  const signs = [
    [paper(0.62, 0.82, ['외출 금지', '휴대폰 반납', '여권은 관리실 보관'], { title: '경고' }), -W / 2 + 0.03, 1.65, 0.4, Math.PI / 2],
    [paper(0.56, 0.74, ['첫 통화 09:00', '마감 21:00', '할당 못 채우면 야간'], { bg: '#cfc9b6', title: '근무표' }), -W / 2 + 0.03, 1.6, 1.7, Math.PI / 2],
    [paper(0.5, 0.36, ['정숙'], { bg: '#a3271c', color: '#f0e6d0' }), -4.4, 1.85, -D / 2 + 0.03, 0],
  ];
  for (const [sign, x, y, z, turn] of signs) {
    sign.position.set(x, y, z);
    sign.rotation.y = turn;
    sign.rotation.z = (Math.random() - 0.5) * 0.05;
    add(sign);
  }
  for (const [x, z, h] of [[-5.9, 3.4, 0.5], [-5.4, 4.1, 0.38], [-5.9, 3.45, 1.0], [5.8, 3.9, 0.45]]) {
    const carton = box(0.62, 0.42, 0.5, '#8a6b48', x, h - 0.27 + 0.04, z);
    carton.rotation.y = x * z * 0.02;
    add(carton);
  }
  colliders.push([-6.3, -5.1, 3.1, 4.5], [5.4, 6.3, 3.6, 4.3]);
  for (let i = 0; i < 9; i++) {
    const x = -5.6 + i * 1.35;
    add(limb([x, 0.012, -1.2 + Math.sin(i) * 0.5], [x + 1.4, 0.012, -1.1 + Math.sin(i + 1) * 0.5], 0.011, '#16171a'));
  }
  // 출입문
  const door = group([box(1.05, 2.1, 0.06, mat('#4c5450', { metalness: 0.35, roughness: 0.6 }), 0.52, 1.05, 0), ball(0.035, '#a8a89f', 0.94, 1, -0.05), box(0.16, 0.05, 0.03, '#a8a89f', 0.9, 1.35, -0.04)], -0.52, 0, D / 2 - 0.04);
  add(door, box(0.08, 2.2, 0.1, '#2b2f2d', -0.58, 1.1, D / 2 - 0.03), box(0.08, 2.2, 0.1, '#2b2f2d', 0.58, 1.1, D / 2 - 0.03), box(1.24, 0.08, 0.1, '#2b2f2d', 0, 2.16, D / 2 - 0.03));

  // 관리책
  const boss = makePerson({ ...BOSS, pose: 'stand' });
  boss.rotation.order = 'YXZ'; // 바라보는 쪽을 기준으로 뒤로 넘어가게
  add(boss);

  // 연기
  const smokeCount = 90;
  const smokeAt = new Float32Array(smokeCount * 3);
  for (let i = 0; i < smokeCount; i++) smokeAt.set([(Math.random() - 0.5) * W, 0.6 + Math.random() * 2.1, (Math.random() - 0.5) * D], i * 3);
  const puff = document.createElement('canvas');
  puff.width = puff.height = 64;
  const pc = puff.getContext('2d');
  const grad = pc.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(190,205,205,.5)');
  grad.addColorStop(1, 'rgba(190,205,205,0)');
  pc.fillStyle = grad;
  pc.fillRect(0, 0, 64, 64);
  const smoke = new T.Points(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(smokeAt, 3)), new T.PointsMaterial({ map: new T.CanvasTexture(puff), size: 2.4, transparent: true, opacity: 0.03, depthWrite: false }));
  add(smoke);

  // 두 번 실패하면 문 앞에 서는 경비
  const guard = makePerson({ ...GUARD, pose: 'stand', baton: true });
  const post = () => {
    guard.position.set(1.15, 0, D / 2 - 0.75);
    guard.rotation.y = Math.PI + 0.25;
    guard.gun.visible = true;
    guard.baton.visible = false;
  };
  post();
  guard.visible = false;
  add(guard);

  // 내 주먹. 카메라를 따라다닌다.
  const { skin, top } = AGENTS[0];
  const knuckles = ball(0.055, mat(skin, { roughness: 0.6 }), 0, 0, 0);
  knuckles.scale.set(1, 0.85, 0.95);
  const hand = group([knuckles, limb([0, -0.01, 0.03], [0.07, -0.1, 0.24], 0.034, mat(skin)), limb([0.06, -0.085, 0.2], [0.2, -0.28, 0.55], 0.052, mat(top, { roughness: 0.95 })),
    ...[-1, 0, 1, 2].map((i) => limb([(i - 0.5) * 0.024, 0.026, -0.036], [(i - 0.5) * 0.024, -0.022, -0.05], 0.0135, mat(skin)))]);
  const fist = group([hand]);
  fist.visible = false;
  add(fist);

  let walked = 0;
  const flash = new T.PointLight('#ffd08a', 0, 8, 1.4);
  add(flash);
  let trap = null; // 문으로 나가려는 사람을 쏠 때: { at, kick }
  let fight = null; // 관리책을 때렸을 때: { side, from, to, moved, jab, hit, down, swing, bang, aim }
  boss.gun.visible = false;
  return {
    scene, desks, boss, fist, colliders, drawBoard,
    bounds: [-W / 2 + 0.35, W / 2 - 0.35, -D / 2 + 0.35, D / 2 - 0.35],
    door: new T.Vector3(0, 1.62, D / 2),
    /** 관리책이 at에 나타나 총을 겨눈다. */
    setTrap(at) {
      trap = { at, kick: 0 };
      boss.gun.visible = true;
    },
    /** 관리책이 돌아보며 물러선다. 내가 설 자리와 경비가 나타날 자리를 돌려준다. */
    startFight(from) {
      const side = from.x < boss.position.x ? -1 : 1;
      const x = T.MathUtils.clamp(boss.position.x, -3.6, 3.6); // 벽 쪽에도 경비가 설 자리를 남긴다
      const { z } = boss.position;
      fight = { side, from: boss.position.x, to: x, moved: 0, jab: 1, hit: -1, down: false, swing: 1, bang: 0, aim: 0 };
      return { eye: new T.Vector3(x + side * 0.92, 1.62, z), face: new T.Vector3(x, 1.52, z), floor: new T.Vector3(x - side * 0.95, 0.2, z), guard: new T.Vector3(x + side * 2.12, 1.45, z) };
    },
    /** 주먹을 뻗는다. 0.16초 뒤에 닿는다. */
    jab() { fight.jab = 0; },
    knock(down) { Object.assign(fight, { hit: 0, down }); },
    /** 경비가 내 뒤에 와 있다. */
    callGuard(at, armed) {
      guard.position.set(at.x, 0, at.z);
      guard.rotation.y = -fight.side * Math.PI / 2;
      guard.gun.visible = armed;
      guard.baton.visible = !armed;
      guard.visible = true;
      fight.aim = armed ? 1 : 0;
    },
    /** 몽둥이를 치켜들었다 내려친다. 0.42초 뒤에 맞는다. */
    strike() { fight.swing = 0; },
    guardFire() { fight.bang = 1; flash.position.set(guard.position.x - fight.side * 0.7, 1.4, guard.position.z + 0.2); },
    /** 모두 제자리로 돌린다. */
    settle() {
      trap = fight = null;
      boss.gun.visible = fist.visible = false;
      boss.rotation.x = 0;
      post();
    },
    fire() { trap.kick = 1; flash.position.copy(trap.at).add(new T.Vector3(0.2, 1.4, 0.8)); },
    setGuard(on) { guard.visible = on; },
    update(t, dt) {
      const flicker = Math.sin(t * 37) * Math.sin(t * 11.3) > 0.55 && Math.sin(t * 0.7) > 0.3 ? 0.25 : 1;
      tubes.forEach(({ tube, lamp }, i) => {
        const level = i === 1 ? flicker : 1;
        lamp.intensity = 13 * level;
        tube.emissiveIntensity = 2.4 * level;
      });
      leds.forEach((led, i) => { led.visible = Math.sin(t * (3 + (i % 7)) + i * 1.7) > -0.35; });
      desks.forEach(({ desk, done }, i) => { desk.phone.led.visible = !done && Math.sin(t * 5 + i) > 0; });
      clerks.forEach((p, i) => p.animate(t + i * 9, dt, { talking: Math.sin(t * 0.5 + i * 2) > -0.2, doubt: 0.25 }));
      flash.intensity = (trap?.kick ?? fight?.bang ?? 0) * 60;
      if (trap) {
        trap.kick = Math.max(0, trap.kick - dt * 9);
        boss.position.copy(trap.at);
        boss.rotation.y = -0.2; // 총 든 팔이 상대를 향하게
        boss.animate(t, dt, { doubt: 0.9, aim: 1, kick: trap.kick });
      } else if (fight) {
        const f = fight;
        f.moved = Math.min(1, f.moved + dt / 0.35);
        f.jab = Math.min(1, f.jab + dt / 0.5);
        f.swing = Math.min(1, f.swing + dt / 0.9);
        f.bang = Math.max(0, f.bang - dt * 9);
        if (f.hit >= 0) f.hit += dt;
        const reel = f.hit < 0 ? 0 : Math.min(1, f.hit * 10) * Math.exp(-f.hit * 1.7);
        const drop = f.down ? Math.min(1, f.hit / 0.8) ** 2 : 0;
        boss.position.set(T.MathUtils.lerp(f.from, f.to, f.moved) - f.side * (f.hit < 0 ? 0 : 0.16 * Math.min(1, f.hit * 6)), 0.13 * drop, boss.position.z);
        boss.rotation.y += (f.side * Math.PI / 2 - boss.rotation.y) * Math.min(1, dt * 14);
        boss.rotation.x = f.down ? -drop * Math.PI / 2 : -0.62 * reel;
        boss.animate(t, dt, f.down ? { fear: 0.3 } : { doubt: 0.95, gaze: 0.9 * reel });
        // 0.16초에 가장 멀리 뻗는다
        const reach = f.jab < 0.32 ? (f.jab / 0.32) ** 2 : 1 - ((f.jab - 0.32) / 0.68) ** 0.7;
        fist.visible = f.jab < 1;
        hand.position.set(0.3 - 0.25 * reach, -0.42 + 0.42 * reach, -0.32 - 0.4 * reach);
      } else {
        walked += dt * 0.55;
        const lap = walked % 18;
        const right = lap < 9;
        boss.position.set(right ? -4.5 + lap : 4.5 - (lap - 9), 0, -0.95);
        boss.rotation.y = right ? Math.PI / 2 : -Math.PI / 2;
        boss.animate(t, dt, { walk: 1, doubt: 0.6, gaze: right ? -0.5 : 0.5 });
      }
      if (guard.visible) guard.animate(t + 2, dt, fight ? { doubt: 0.9, aim: fight.aim, kick: fight.aim ? fight.bang : swingAt(fight.swing) * 4 } : { doubt: 0.6 });
      smoke.rotation.y = t * 0.008;
    },
  };
}
