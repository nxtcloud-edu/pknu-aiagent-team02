// 통화 중에 보이는 피해자의 공간
import { T, ball, box, canvasPlane, cyl, glow, grime, group, limb, makePerson, mat, plane, write } from './kit.js';
import { VICTIMS } from './looks.js';

function room({ w, d, h = 2.5, wall, floor, tiles = 0, ambient = ['#7f8da6', '#2b221c', 0.5] }) {
  const scene = new T.Scene();
  scene.background = new T.Color('#07080b');
  const base = plane(w, d, grime(floor, { repeat: [2, 2], lines: tiles, dark: 0.12, roughness: 0.6 }), 0, 0, 0);
  base.rotation.x = -Math.PI / 2;
  const top = plane(w, d, mat('#a19c92'), 0, h, 0);
  top.rotation.x = Math.PI / 2;
  scene.add(base, top);
  for (const [sw, x, z, turn] of [[w, 0, -d / 2, 0], [d, -w / 2, 0, Math.PI / 2], [d, w / 2, 0, -Math.PI / 2]]) {
    const side = plane(sw, h, grime(wall, { repeat: [2, 1], spots: 120, dark: 0.025 }), x, h / 2, z);
    side.rotation.y = turn;
    scene.add(side);
  }
  scene.add(new T.HemisphereLight(...ambient));
  return scene;
}

function lamp(scene, color, power, x, y, z, target, angle = 0.9) {
  const light = new T.SpotLight(color, power, 9, angle, 0.7, 1.7);
  light.position.set(x, y, z);
  light.target.position.set(...target);
  light.castShadow = true;
  light.shadow.mapSize.set(2048, 2048);
  light.shadow.bias = -0.0005;
  light.shadow.radius = 4;
  scene.add(light, light.target);
  return light;
}
function point(scene, color, power, x, y, z, range = 5) {
  const light = new T.PointLight(color, power, range, 1.8);
  light.position.set(x, y, z);
  scene.add(light);
  return light;
}

function nightWindow(w, h, sky) {
  const view = canvasPlane(w, h, (c, cw, ch) => {
    const g = c.createLinearGradient(0, 0, 0, ch);
    sky.forEach((color, i) => g.addColorStop(i / (sky.length - 1), color));
    c.fillStyle = g;
    c.fillRect(0, 0, cw, ch);
    for (let i = 0; i < 7; i++) {
      const bw = cw * (0.1 + Math.random() * 0.1);
      const bh = ch * (0.3 + Math.random() * 0.4);
      const x = i * cw * 0.15;
      c.fillStyle = '#10141d';
      c.fillRect(x, ch - bh, bw, bh);
      for (let k = 0; k < 60; k++) {
        if (Math.random() < 0.5) continue;
        c.fillStyle = Math.random() < 0.7 ? 'rgba(255,214,150,.75)' : 'rgba(190,215,255,.6)';
        c.fillRect(x + 6 + (k % 5) * ((bw - 10) / 5), ch - bh + 8 + Math.floor(k / 5) * 13, 6, 6);
      }
    }
  }, { lit: true });
  const frame = mat('#6e6a62');
  return group([view, box(w + 0.1, 0.06, 0.06, frame, 0, h / 2, 0.01), box(w + 0.1, 0.06, 0.09, frame, 0, -h / 2, 0.02), box(0.06, h, 0.06, frame, -w / 2, 0, 0.01), box(0.06, h, 0.06, frame, w / 2, 0, 0.01), box(0.04, h, 0.05, frame, 0, 0, 0.01)]);
}
const place = (object, x, y, z, turn = 0) => {
  object.position.set(x, y, z);
  object.rotation.y = turn;
  return object;
};
function seat(x, z, color, back = true, turn = 0) {
  const parts = [box(0.42, 0.045, 0.42, color, 0, 0.455, 0, 0.012)];
  for (const [a, b] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) parts.push(cyl(0.017, 0.014, 0.44, '#3a2c20', a, 0.22, b, 10));
  if (back) parts.push(box(0.4, 0.09, 0.03, color, 0, 0.9, -0.19), box(0.4, 0.07, 0.03, color, 0, 0.72, -0.19), box(0.035, 0.5, 0.035, color, -0.18, 0.7, -0.19), box(0.035, 0.5, 0.035, color, 0.18, 0.7, -0.19));
  return group(parts, x, 0, z, turn);
}
function table(w, d, color, x, z, y = 0.72) {
  const legs = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => box(0.05, y, 0.05, color, a * (w / 2 - 0.06), y / 2, b * (d / 2 - 0.06)));
  return group([box(w, 0.04, d, color, 0, y, 0, 0.012), ...legs], x, 0, z);
}

// ───────────── 사건 01: 아파트 식탁, 저녁 ─────────────
function apartment() {
  const scene = room({ w: 5.2, d: 4.4, wall: '#b9aa92', floor: '#7d5f43', tiles: 3 });
  const add = (...parts) => scene.add(...parts);
  const person = makePerson(VICTIMS.kidnap);
  person.position.set(0, 0.49, -0.35);
  add(person, seat(0, -0.38, '#6d4c31'), table(1.5, 0.8, '#86603d', 0, 0.42));

  // 장 봐 온 것과 가방
  add(box(0.2, 0.24, 0.13, '#8f744d', -0.55, 0.86, 0.35), limb([-0.6, 0.95, 0.33], [-0.66, 1.12, 0.3], 0.011, '#4f6d3f'), limb([-0.55, 0.95, 0.35], [-0.51, 1.15, 0.33], 0.01, '#5b7a48'), cyl(0.04, 0.036, 0.09, '#d9d3c7', 0.5, 0.785, 0.28));
  const notice = canvasPlane(0.2, 0.28, (c, w, h) => {
    c.fillStyle = '#ece6d6';
    c.fillRect(0, 0, w, h);
    write(c, '학원 시간표', w / 2, h * 0.12, w * 0.11, '#2c3b57', 800, 'center');
    ['월 수학 5:00', '화 영어 5:30', '수 수학 5:00', '목 영어 5:30'].forEach((t, i) => write(c, t, w * 0.12, h * (0.3 + i * 0.15), w * 0.09, '#333', 600));
  });
  notice.rotation.x = -Math.PI / 2;
  notice.rotation.z = 0.3;
  notice.position.set(0.24, 0.744, 0.5);
  add(notice);

  // 냉장고와 아이 그림
  const fridge = box(0.78, 1.8, 0.7, mat('#b9bcbc', { metalness: 0.35, roughness: 0.4 }), -1.95, 0.9, -1.78, 0.02);
  add(fridge, box(0.76, 0.012, 0.01, '#73777a', -1.95, 1.15, -1.425), box(0.025, 0.4, 0.03, '#85898b', -1.64, 1.4, -1.41), box(0.025, 0.4, 0.03, '#85898b', -1.64, 0.85, -1.41));
  const drawing = canvasPlane(0.3, 0.22, (c, w, h) => {
    c.fillStyle = '#f2ecdb';
    c.fillRect(0, 0, w, h);
    c.lineWidth = 12;
    [['#c8473d', 0.32, 0.5], ['#3d6fb5', 0.6, 0.6]].forEach(([color, x, s]) => {
      c.strokeStyle = color;
      c.beginPath();
      c.arc(w * x, h * (0.95 - s), h * 0.1, 0, 7);
      c.moveTo(w * x, h * (1.05 - s));
      c.lineTo(w * x, h * 0.75);
      c.lineTo(w * (x - 0.06), h * 0.9);
      c.moveTo(w * x, h * 0.75);
      c.lineTo(w * (x + 0.06), h * 0.9);
      c.stroke();
    });
    write(c, '엄마랑 나', w / 2, h * 0.12, h * 0.12, '#444', 700, 'center');
  });
  add(place(drawing, -2.05, 1.42, -1.42));

  // 싱크대
  add(box(2.3, 0.85, 0.55, '#8c8373', -0.35, 0.425, -1.9), box(2.34, 0.04, 0.6, mat('#4c4a47', { roughness: 0.3 }), -0.35, 0.87, -1.88), box(2.3, 0.6, 0.32, '#9a917f', -0.35, 1.95, -2.02));
  for (let i = 0; i < 4; i++) add(box(0.012, 0.75, 0.01, '#6b6456', -1.2 + i * 0.57, 0.42, -1.62), box(0.012, 0.56, 0.01, '#6b6456', -1.2 + i * 0.57, 1.95, -1.855));
  add(cyl(0.13, 0.12, 0.14, mat('#a5a8a8', { metalness: 0.7, roughness: 0.3 }), -0.9, 0.96, -1.85), box(1.6, 0.015, 0.03, glow('#ffe0ab', 1.6), -0.35, 1.64, -1.95));
  point(scene, '#ffd49a', 2.2, -0.35, 1.5, -1.65, 3);

  // 비어 있는 아이 자리: 학원 가방과 작은 책상
  add(place(nightWindow(1.35, 1.15, ['#141c36', '#3c3f66', '#b26a4a']), 1.65, 1.5, -2.16));
  add(seat(1.5, -0.95, '#d08c3c', true, -0.5));
  const bag = group([box(0.3, 0.36, 0.15, '#d3a935', 0, 0.2, 0, 0.03), box(0.22, 0.14, 0.05, '#b88f28', 0, 0.13, 0.09, 0.015), ball(0.025, '#c2493f', 0.12, 0.3, 0.09)], 1.5, 0.48, -0.9, -0.5);
  add(bag);
  const clock = canvasPlane(0.34, 0.34, (c, w) => {
    c.fillStyle = '#e9e4d6';
    c.beginPath();
    c.arc(w / 2, w / 2, w * 0.48, 0, 7);
    c.fill();
    c.strokeStyle = '#2b2b2b';
    c.lineWidth = 16;
    c.stroke();
    for (const [turn, len, width] of [[(6 + 40 / 60) / 12, 0.24, 18], [40 / 60, 0.36, 11]]) {
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(w / 2, w / 2);
      c.lineTo(w / 2 + Math.sin(turn * Math.PI * 2) * w * len, w / 2 - Math.cos(turn * Math.PI * 2) * w * len);
      c.stroke();
    }
  });
  clock.material.transparent = true;
  add(place(clock, 0.62, 2.12, -1.84 - 0.34));

  // 식탁 등
  add(limb([0, 2.5, 0.35], [0, 1.95, 0.35], 0.006, '#222'), cyl(0.06, 0.2, 0.16, '#3d4a45', 0, 1.88, 0.35), ball(0.05, glow('#ffe2b0', 3), 0, 1.82, 0.35));
  lamp(scene, '#ffd9a6', 17, 0.55, 2.35, 1.5, [0, 0.8, -0.3]);
  point(scene, '#ffca8a', 2.6, 0, 1.65, 0.35, 4);
  point(scene, '#5a78c8', 3, 1.7, 1.6, -1.4, 3.5);
  return {
    scene, person,
    shots: [[[0.75, 1.32, 2.0], [0, 0.98, -0.3]], [[0.32, 1.2, 1.1], [0.02, 1.13, -0.3]], [[-1.0, 1.3, 1.35], [0.12, 1.05, -0.35]], [[0.1, 1.22, 0.75], [0, 1.17, -0.3]]],
  };
}

// ───────────── 사건 02: 마감한 식당, 밤 ─────────────
function restaurant() {
  const scene = room({ w: 6, d: 5, h: 2.6, wall: '#8d8470', floor: '#5e564c', tiles: 6, ambient: ['#5b6c80', '#261d16', 0.42] });
  const add = (...parts) => scene.add(...parts);
  const person = makePerson(VICTIMS.loan);
  person.position.set(0, 0.49, -0.4);
  add(person, seat(0, -0.42, '#4d3524'), table(1.3, 0.78, '#6d4a2d', 0, 0.4));

  // 장부, 계산기, 고지서
  const sheet = (title, lines, w = 0.21, h = 0.29) => {
    const p = canvasPlane(w, h, (c, cw, ch) => {
      c.fillStyle = '#e9e4d8';
      c.fillRect(0, 0, cw, ch);
      write(c, title, cw / 2, ch * 0.12, cw * 0.1, '#8f2219', 800, 'center');
      lines.forEach((line, i) => write(c, line, cw * 0.08, ch * (0.3 + i * 0.13), cw * 0.075, '#2b2b2b', 600));
    });
    p.rotation.x = -Math.PI / 2;
    return p;
  };
  const bill = sheet('대출 이자 납입 안내', ['운전자금 대출', '연체 1개월', '납입 기한 경과', '즉시 납부 요망']);
  bill.position.set(0.28, 0.744, 0.42);
  bill.rotation.z = -0.25;
  const rent = sheet('임대료 청구서', ['월세', '관리비', '합계']);
  rent.position.set(-0.36, 0.744, 0.5);
  rent.rotation.z = 0.35;
  add(bill, rent, box(0.1, 0.02, 0.15, '#25282c', 0.02, 0.752, 0.56), box(0.08, 0.006, 0.03, glow('#a8c2a0', 0.4), 0.02, 0.764, 0.51));
  add(cyl(0.03, 0.03, 0.17, mat('#2f7a4a', { roughness: 0.2, transparent: true, opacity: 0.85 }), 0.52, 0.825, 0.22), cyl(0.012, 0.028, 0.07, mat('#2f7a4a', { roughness: 0.2 }), 0.52, 0.94, 0.22), cyl(0.022, 0.017, 0.045, mat('#c8d6d2', { transparent: true, opacity: 0.5, roughness: 0.1 }), 0.4, 0.763, 0.2));

  // 메뉴판
  const menu = canvasPlane(2.1, 0.95, (c, w, h) => {
    c.fillStyle = '#2c2119';
    c.fillRect(0, 0, w, h);
    [['김치찌개', '9,000'], ['제육볶음', '10,000'], ['된장찌개', '8,500'], ['계란말이', '8,000']].forEach(([name, price], i) => {
      write(c, name, w * 0.06, h * (0.17 + i * 0.22), h * 0.13, '#e8d7b0', 800);
      write(c, price, w * 0.94, h * (0.17 + i * 0.22), h * 0.13, '#e0a35a', 700, 'right');
    });
  }, { px: 768 });
  add(box(2.2, 1.04, 0.04, '#4b3626', -0.9, 1.85, -2.47), place(menu, -0.9, 1.85, -2.44));

  // 불 켜진 음료 냉장고
  const fridge = group([box(0.8, 1.85, 0.6, '#23282d', 0, 0.925, 0), box(0.68, 1.5, 0.02, glow('#bcd9e6', 0.55), 0, 1, 0.3)], 1.75, 0, -2.1);
  for (let r = 0; r < 4; r++) {
    fridge.add(box(0.68, 0.015, 0.1, '#8b9296', 0, 0.36 + r * 0.36, 0.34));
    for (let k = 0; k < 7; k++) fridge.add(cyl(0.028, 0.03, 0.21, mat(['#2f7a4a', '#7a4a22', '#4a7a9a', '#2f7a4a'][r], { roughness: 0.25 }), -0.27 + k * 0.09, 0.475 + r * 0.36, 0.35, 12));
  }
  add(fridge);
  point(scene, '#a9d4ea', 4.5, 1.7, 1.2, -1.3, 3.6);

  // 의자를 올려 둔 빈 식탁
  for (const [x, z] of [[-2, -1.2], [2.15, 0.1], [-2.15, 0.9]]) {
    add(table(1, 0.7, '#5c3f28', x, z));
    for (const s of [-0.24, 0.24]) {
      const up = seat(0, 0, '#4d3524', false);
      up.rotation.set(Math.PI, 0.2 * s, 0);
      up.position.set(x + s, 1.21, z);
      add(up);
    }
  }
  // 창밖 간판 빛
  add(place(nightWindow(1.7, 1.2, ['#0a0d18', '#1d1a30', '#46243a']), -2.96, 1.45, -0.4, Math.PI / 2));
  const neon = point(scene, '#ff4a5e', 5, -2.3, 1.7, -0.4, 4.5);
  add(limb([0, 2.6, 0.3], [0, 2.02, 0.3], 0.006, '#1c1c1c'), cyl(0.09, 0.23, 0.13, '#54271e', 0, 1.95, 0.3), ball(0.05, glow('#ffe0ac', 3), 0, 1.89, 0.3));
  lamp(scene, '#ffd6a8', 17, -0.6, 2.45, 1.4, [0, 0.8, -0.35], 0.8);
  point(scene, '#ffc27c', 2.6, 0, 1.7, 0.35, 3.5);
  return {
    scene, person,
    update: (t) => { neon.intensity = Math.sin(t * 23) * Math.sin(t * 3.1) > 0.8 ? 1.5 : 5; },
    shots: [[[-0.95, 1.38, 2.1], [0.1, 1.0, -0.4]], [[0.38, 1.2, 1.1], [0.02, 1.12, -0.35]], [[1.0, 1.3, 1.3], [-0.1, 1.04, -0.4]], [[-0.1, 1.2, 0.75], [0, 1.15, -0.35]]],
  };
}

// ───────────── 사건 03: 오피스텔 원룸, 밤 ─────────────
function studio() {
  const scene = room({ w: 4.8, d: 4.4, wall: '#6f7682', floor: '#6a5747', tiles: 3, ambient: ['#5a6c94', '#1c1a22', 0.5] });
  const add = (...parts) => scene.add(...parts);
  const person = makePerson(VICTIMS.prosecutor);
  person.position.set(0, 0.5, -0.35);
  add(person, group([box(0.5, 0.08, 0.48, '#202329', 0, 0.45, 0, 0.03), box(0.46, 0.62, 0.07, '#24282f', 0, 0.86, -0.24, 0.03), cyl(0.03, 0.03, 0.4, '#55585c', 0, 0.22, 0), cyl(0.28, 0.3, 0.04, '#1b1d21', 0, 0.05, 0, 5)], 0, 0, -0.35));

  // 책상은 비스듬히 앞에: 노트북 화면이 얼굴을 비춘다
  add(table(1.7, 0.7, '#8a7358', 0.15, 0.5));
  const laptop = group([box(0.33, 0.016, 0.23, mat('#8d9196', { metalness: 0.6, roughness: 0.35 }), 0, 0, 0)], 0.42, 0.75, 0.42, Math.PI + 0.35);
  const lid = group([box(0.33, 0.22, 0.01, mat('#8d9196', { metalness: 0.6, roughness: 0.35 }), 0, 0.11, 0), plane(0.31, 0.2, glow('#a9c6f5', 0.9), 0, 0.11, 0.007)], 0, 0.005, -0.115);
  lid.rotation.x = -0.3;
  laptop.add(lid);
  add(laptop, cyl(0.042, 0.036, 0.1, '#d6d2c8', -0.35, 0.79, 0.42), box(0.2, 0.03, 0.27, '#a04a3c', -0.6, 0.755, 0.5), box(0.19, 0.025, 0.26, '#38506e', -0.59, 0.783, 0.5));
  point(scene, '#9dbcff', 2.6, 0.25, 1.05, 0.25, 2.4);

  // 책장
  const shelf = group([box(1.1, 0.03, 0.26, '#51443a', 0, 1.35, 0), box(1.1, 0.03, 0.26, '#51443a', 0, 1.75, 0), box(1.1, 0.03, 0.26, '#51443a', 0, 0.95, 0), box(0.03, 1.9, 0.26, '#51443a', -0.55, 0.95, 0), box(0.03, 1.9, 0.26, '#51443a', 0.55, 0.95, 0)], -1.45, 0, -2.02);
  for (let i = 0; i < 38; i++) {
    const h = 0.2 + ((i * 7) % 5) * 0.022;
    const row = i % 3;
    shelf.add(box(0.028, h, 0.18, ['#8c4a3c', '#3f5a74', '#b5a78a', '#4c6652', '#2e3138', '#a8803f'][(i * 5) % 6], -0.47 + Math.floor(i / 3) * 0.066, [0.965, 1.365, 1.765][row] + h / 2, 0));
  }
  add(shelf);

  // 침대와 창
  add(box(1.15, 0.32, 2, '#4a3f38', 1.75, 0.16, -1.1), box(1.1, 0.2, 1.95, '#8d93a3', 1.75, 0.41, -1.1, 0.05), box(1.12, 0.12, 1.25, '#3f4c69', 1.75, 0.5, -0.75, 0.05), box(0.6, 0.13, 0.36, '#c5c8cf', 1.75, 0.56, -1.82, 0.05));
  add(place(nightWindow(1.7, 1.2, ['#0b1024', '#1c2547', '#3a3558']), 0.55, 1.55, -2.16));
  for (let i = 0; i < 9; i++) add(box(1.76, 0.012, 0.045, '#9aa0aa', 0.55, 2.12 - i * 0.05, -2.08));
  add(cyl(0.09, 0.07, 0.16, '#b9b4a8', -0.62, 0.08, -1.95), ...[0, 1, 2, 3, 4, 5].map((i) => limb([-0.62, 0.16, -1.95], [-0.62 + Math.cos(i) * 0.2, 0.62 + (i % 3) * 0.14, -1.9 + Math.sin(i) * 0.14], 0.012, '#3f6b48')));
  add(cyl(0.014, 0.014, 1.5, '#2a2c30', -2.05, 0.75, -0.7), cyl(0.1, 0.17, 0.22, glow('#ffc98c', 0.9), -2.05, 1.55, -0.7));
  point(scene, '#ffb870', 6, -1.95, 1.5, -0.6, 4);
  point(scene, '#5f7de0', 4, 0.6, 1.6, -1.6, 3.6);
  lamp(scene, '#cfdcff', 15, 0.9, 2.3, 1.6, [0, 0.85, -0.3], 0.8);
  return {
    scene, person,
    shots: [[[-0.8, 1.35, 2.0], [0.05, 1.02, -0.3]], [[-0.3, 1.22, 1.1], [0.02, 1.15, -0.3]], [[1.05, 1.3, 1.25], [-0.1, 1.06, -0.35]], [[0.08, 1.24, 0.75], [0, 1.18, -0.3]]],
  };
}

export const homes = { kidnap: apartment, loan: restaurant, prosecutor: studio };
