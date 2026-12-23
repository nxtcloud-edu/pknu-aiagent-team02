// 결말 장면: 범죄단지 뒷마당, 국경 도로, 공항
import { T, ball, box, canvasPlane, cyl, glow, grime, group, limb, makePerson, mat, plane, write } from './kit.js';
import { AGENTS, BOSS, GUARD, MOTHER, OFFICERS } from './looks.js';

/** 얼굴 사진을 찍을 작은 방 */
export function studio(look) {
  const scene = new T.Scene();
  scene.background = new T.Color('#2b3136');
  const person = makePerson({ ...look, pose: 'stand', gun: false });
  const key = new T.DirectionalLight('#fff6ea', 1.9);
  key.position.set(0.9, 2.1, 3.2);
  const rim = new T.DirectionalLight('#7fa4c8', 1.6);
  rim.position.set(-2, 2, -1);
  scene.add(person, key, rim, new T.HemisphereLight('#d5dfe6', '#5a504a', 0.9));
  return { scene, person };
}

/** 정해 둔 자리 사이로 카메라를 옮긴다. */
function director(shots, first) {
  let shot = shots[first];
  let since = 0;
  let length = 6;
  return {
    /** 카메라 자리를 바꾸고 알맞은 화각을 돌려준다. */
    cut(name, seconds) {
      [shot, since, length] = [shots[name], 0, seconds];
      return shot[3];
    },
    move(camera, dt, calm, spread = 0) {
      since += dt;
      const k = calm ? 0 : Math.min(1, since / length);
      const [from, to, look, , fixed] = shot;
      camera.position.fromArray(from).lerp(new T.Vector3(...to), k * k * (3 - 2 * k));
      // 여럿이거나 세로 화면이면 모두 보이게 물러난다.
      const back = fixed ? 1 : 1 + spread + (camera.aspect < 1 ? 0.3 : 0);
      camera.position.x = look[0] + (camera.position.x - look[0]) * back;
      camera.position.z = look[2] + (camera.position.z - look[2]) * back;
      camera.lookAt(...look);
    },
  };
}

function officer(look, label) {
  const p = makePerson({ ...look, pose: 'stand' });
  for (const s of [-1, 1]) {
    const vest = canvasPlane(0.2, 0.075, (c, w, h) => {
      c.fillStyle = '#e8d43a';
      c.fillRect(0, 0, w, h);
      write(c, label, w / 2, h / 2, h * 0.6, '#141a28', 900, 'center');
    }, { px: 256 });
    vest.position.set(0, 1.3, s * 0.13);
    vest.rotation.y = s < 0 ? Math.PI : 0;
    p.add(vest);
  }
  return p;
}

/** 불 켜진 숙소. 창마다 쇠창살이 있다. */
function dormitory(w, h) {
  return canvasPlane(w, h, (c, cw, ch) => {
    c.fillStyle = '#14171a';
    c.fillRect(0, 0, cw, ch);
    for (let r = 0; r < 3; r++) for (let k = 0; k < 9; k++) {
      const [x, y] = [cw * (0.05 + k * 0.103), ch * (0.08 + r * 0.3)];
      c.fillStyle = (k * 7 + r * 5) % 4 ? '#22282b' : '#c79a4e';
      c.fillRect(x, y, cw * 0.07, ch * 0.17);
      c.fillStyle = '#0b0d0f';
      for (let b = 0; b < 6; b++) c.fillRect(x + b * cw * 0.013, y, 3, ch * 0.17);
    }
  }, { lit: true, px: 1024 });
}
function barbedWall(z) {
  const parts = [plane(26, 3.2, grime('#5a5a53', { repeat: [5, 1], spots: 1500, dark: 0.22 }), 0, 1.6, z), box(26, 0.14, 0.3, '#2c2d2b', 0, 3.22, z)];
  for (let i = 0; i < 60; i++) {
    const at = (k) => [-13 + k * 0.44, 3.55 + Math.sin(k * 2.1) * 0.17, z + Math.cos(k * 2.1) * 0.17];
    parts.push(limb(at(i), at(i + 1), 0.009, '#83888a'));
  }
  return parts;
}
function night(near, far) {
  const scene = new T.Scene();
  scene.background = new T.Color('#05070a');
  scene.fog = new T.Fog('#0a0d10', near, far);
  return scene;
}

const DROPS = 70;
/** 머리에서 튀는 핏방울과 바닥에 번지는 피 */
function makeBlood(scene) {
  const red = '#6d0705';
  const at = new Float32Array(DROPS * 3).fill(-9);
  const speed = Array.from({ length: DROPS }, () => new T.Vector3());
  const geometry = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(at, 3));
  const drops = new T.Points(geometry, new T.PointsMaterial({ color: red, size: 0.035 }));
  drops.frustumCulled = false;
  scene.add(drops);
  const pools = [];
  return {
    burst(x, y, z, poolZ) {
      speed.forEach((v, i) => {
        at.set([x, y, z], i * 3);
        v.set((Math.random() - 0.5) * 2.2, Math.random() * 2, 0.6 + Math.random() * 3.4);
      });
      const pool = new T.Mesh(new T.CircleGeometry(0.42, 40), mat(red, { roughness: 0.15, name: 'blood' }));
      const edge = pool.geometry.attributes.position;
      for (let i = 1; i < edge.count; i++) {
        const k = 0.75 + 0.25 * Math.sin(i * 0.9) * Math.sin(i * 0.31 + x * 9);
        edge.setXY(i, edge.getX(i) * k, edge.getY(i) * k);
      }
      edge.setXY(edge.count - 1, edge.getX(1), edge.getY(1));
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(x, 0.012 + pools.length * 0.001, poolZ);
      pool.scale.setScalar(0.01);
      pool.userData.age = -0.7;
      pool.receiveShadow = true;
      scene.add(pool);
      pools.push(pool);
    },
    update(dt) {
      speed.forEach((v, i) => {
        if (at[i * 3 + 1] < 0.015) return;
        v.y -= 9.8 * dt;
        at[i * 3] += v.x * dt;
        at[i * 3 + 1] = Math.max(0.014, at[i * 3 + 1] + v.y * dt);
        at[i * 3 + 2] += v.z * dt;
      });
      geometry.attributes.position.needsUpdate = true;
      pools.forEach((p) => {
        p.userData.age += dt;
        p.scale.setScalar(Math.max(0.01, 1 - Math.exp(-Math.max(0, p.userData.age) * 0.6)));
      });
    },
  };
}

/** 앞이 +z를 보는 승합차 */
function makeVan() {
  const van = group([box(1.9, 1.5, 3.6, mat('#23282c', { roughness: 0.4, metalness: 0.4 }), 0, 1.05, 0, 0.12), box(1.6, 0.6, 0.05, mat('#0b0e11', { roughness: 0.15 }), 0, 1.4, 1.8)]);
  for (const s of [-1, 1]) {
    const lens = cyl(0.12, 0.12, 0.05, glow('#fff1cf', 5), s * 0.68, 0.72, 1.83);
    lens.rotation.x = Math.PI / 2;
    van.add(lens);
    for (const z of [-1.2, 1.2]) {
      const wheel = cyl(0.33, 0.33, 0.2, '#101113', s * 0.86, 0.33, z);
      wheel.rotation.z = Math.PI / 2;
      van.add(wheel);
    }
  }
  return van;
}

/** raid: 경찰이 들어온 뒤, beat: 달아났다가 끌려온 뒤, gore: 피 표현 */
export function makeYard(count, { raid = false, beat = false, gore = true } = {}) {
  const scene = night(6, 22);
  const add = (...parts) => scene.add(...parts);
  const ground = plane(26, 22, grime('#3f3b35', { repeat: [5, 5], spots: 1200, dark: 0.3, roughness: 0.85 }), 0, 0, 0);
  ground.rotation.x = -Math.PI / 2;
  const block = dormitory(17, 7);
  block.position.set(2, 4.6, -8);
  add(ground, block, ...barbedWall(-4.6));

  // 승합차 전조등이 비스듬히 비춘다
  const van = makeVan();
  van.position.set(-4.6, 0, -2.6);
  van.rotation.y = 0.75;
  const beam = new T.SpotLight('#ffe9c2', 90, 16, 0.62, 0.6, 1.5);
  beam.position.set(-3.1, 0.95, -1.0);
  beam.target.position.set(1.2, 0.5, 1.0);
  beam.castShadow = true;
  beam.shadow.mapSize.set(1024, 1024);
  beam.shadow.bias = -0.0008;
  const lamp = new T.SpotLight('#ffb468', 70, 14, 0.75, 0.7, 1.6);
  lamp.position.set(2.6, 4.6, 3.4);
  lamp.target.position.set(0, 0.4, 0);
  add(van, beam, beam.target, lamp, lamp.target, new T.HemisphereLight('#5b7288', '#1c1712', 0.75));
  van.updateMatrixWorld(true);
  van.attach(beam);
  van.attach(beam.target);

  const spots = Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * 0.85);
  const agents = spots.map((x, i) => {
    const p = makePerson({ ...AGENTS[i], pose: raid ? 'stand' : 'kneel' });
    p.position.set(raid ? x - 1.1 : x, 0, raid ? 1.2 : 0.3);
    if (raid) p.rotation.y = 0.5;
    add(p);
    return p;
  });
  const guard = makePerson(raid ? { ...GUARD, pose: 'kneel' } : { ...GUARD, pose: 'stand', gun: !beat, baton: beat });
  guard.position.set(raid ? 0.9 : spots[0], 0, raid ? -0.6 : -0.95);
  if (beat) {
    guard.position.set(0.78, 0, 0.12);
    guard.rotation.y = -1.45;
  }
  const boss = makePerson(raid ? { ...BOSS, pose: 'kneel' } : { ...BOSS, pose: 'stand' });
  boss.position.set(raid ? 1.9 : spots.at(-1) + 1.35, 0, raid ? -0.4 : -0.75);
  boss.rotation.y = raid ? -0.2 : -0.65;
  if (boss.gun) boss.gun.visible = false;
  const flash = new T.PointLight('#ffd08a', 0, 9, 1.4);
  add(guard, boss, flash);

  const police = raid ? [[0.7, -1.7], [2.1, -1.5], [3.1, 0.2], [-2.6, 0.6]].map(([x, z], i) => {
    const p = officer(OFFICERS[i], 'POLICE');
    p.position.set(x, 0, z);
    p.rotation.y = x < 0 ? 0.9 : -0.25;
    add(p);
    return p;
  }) : [];
  const sirens = ['#ff2418', '#2a55ff'].map((color, i) => {
    const light = new T.PointLight(color, 0, 18, 1.1);
    light.position.set(i ? 5 : -5, 3.4, raid ? 2.4 : -6);
    add(light);
    return light;
  });

  const blood = gore && !raid && !beat ? makeBlood(scene) : null;
  const eye = spots[0];
  const camera = director({
    wide: [[2.3, 1.15, 3.9], [1.7, 1.05, 3.4], [0.1, 0.85, -0.2], 60],
    face: [[eye + 0.42, 1.0, 1.75], [eye + 0.3, 1.02, 1.6], [eye + 0.02, 1.12, 0.2], 34, true],
    lens: [[eye + 0.12, 0.72, 2.35], [eye + 0.12, 0.6, 2.4], [eye, 0.98, 0], 50, true],
    after: [[1.5, 0.5, 3.6], [2.1, 2.6, 4.9], [0.1, 0.25, 0.5], 58],
    ground: [[-1.5, 0.42, 3.1], [-1.2, 0.36, 2.8], [0.15, 0.55, 0.5], 46, true],
    van: [[3.5, 1.1, 3.4], [3.9, 1.25, 3.7], [-1.6, 0.9, -0.4], 56],
  }, 'wide');
  const state = { target: 0, aim: 0, down: 0, bang: 0, siren: raid ? 1 : 0, drive: 0, go: false, swing: 1, hurt: 0, blows: 0 };
  const fallen = agents.map(() => 0);
  return {
    scene,
    cut: camera.cut,
    aim() { state.aim = 1; },
    fire() {
      const x = spots[state.down];
      state.down += 1;
      state.bang = 1;
      flash.position.set(guard.position.x + 0.1, 1.35, -0.1);
      blood?.burst(x, 1.15, 0.4, 1.55);
      state.target = Math.min(count - 1, state.down);
    },
    /** 몽둥이를 치켜들었다 내려친다. 0.42초 뒤에 맞는다. */
    strike() { state.swing = 0; },
    siren(level) { state.siren = level; },
    /** 상담원들을 태우고 떠난다. */
    leave() {
      state.go = true;
      agents.forEach((p) => { p.visible = false; });
      guard.visible = false;
    },
    update(t, dt, view, calm) {
      camera.move(view, dt, calm, (count - 1) * 0.08);
      state.bang = Math.max(0, state.bang - dt * 9);
      flash.intensity = state.bang * 60;
      if (state.go) {
        state.drive += dt * Math.min(3.2, 0.4 + state.drive * 0.8);
        van.position.set(-4.6 + Math.sin(0.75) * state.drive, 0, -2.6 + Math.cos(0.75) * state.drive);
      }
      const before = state.swing;
      state.swing = Math.min(1, state.swing + dt / 0.9);
      if (before < 0.47 && state.swing >= 0.47) [state.hurt, state.blows] = [1, state.blows + 1];
      state.hurt = Math.max(0, state.hurt - dt * 2.4);
      if (!raid && !beat && state.bang === 0) guard.position.x += (spots[state.target] - guard.position.x) * Math.min(1, dt * 6);
      agents.forEach((p, i) => {
        if (beat) {
          // 맞을 때마다 앞으로 무너지고, 세 번째에 쓰러진다.
          fallen[i] += (Math.min(1, state.blows / 3) - fallen[i]) * Math.min(1, dt * 5);
          p.position.x = -0.07 * state.hurt;
          p.rotation.z = 0.12 * state.hurt;
          p.animate(t, dt, { fear: 1, fall: fallen[i] ** 2 });
          return;
        }
        if (i < state.down) fallen[i] = Math.min(1, fallen[i] + dt * 1.9);
        p.animate(t + i * 3, dt, fallen[i] ? { fall: fallen[i] ** 2 } : { fear: raid ? 0.35 : 1, gaze: Math.sin(t * 0.7 + i) * 0.2 });
      });
      guard.animate(t, dt, raid ? { fear: 0.6 } : { doubt: 0.6, aim: state.aim, kick: beat ? swingAt(state.swing) * 4 : state.bang });
      boss.animate(t + 4, dt, raid ? { fear: 0.8 } : { doubt: 0.7, gaze: 0.2 });
      police.forEach((p, i) => p.animate(t + i * 2, dt, { doubt: 0.6, aim: i < 2 ? 0.55 : 0 }));
      sirens.forEach((light, i) => { light.intensity = 60 * state.siren * Math.max(0, Math.sin(t * 5 + i * Math.PI)); });
      blood?.update(dt);
    },
  };
}

/** 팔을 드는 각도(라디안). 천천히 치켜들었다가 빠르게 내려친다. */
const swingAt = (k) => (k < 0.36 ? 2.7 * Math.sin((k / 0.36) * (Math.PI / 2)) : k < 0.47 ? 2.7 - ((k - 0.36) / 0.11) * 1.9 : 0.8 * (1 - (k - 0.47) / 0.53));

/** 담장을 넘은 뒤의 국경 도로. chase: 승합차가 뒤쫓아 와 붙잡는다. */
export function makeRoad({ chase = false } = {}) {
  const scene = night(8, 34);
  const ground = plane(40, 40, grime('#33372a', { repeat: [9, 9], spots: 1500, dark: 0.35, roughness: 1 }), 0, 0, 0);
  ground.rotation.x = -Math.PI / 2;
  const road = plane(3.4, 40, grime('#4b3f31', { repeat: [1, 8], spots: 900, dark: 0.25, roughness: 1 }), 0, 0.01, 0);
  road.rotation.x = -Math.PI / 2;
  const block = dormitory(17, 7);
  block.position.set(1, 4.6, -16);
  scene.add(ground, road, block, ...barbedWall(-12.5));
  for (let i = 0; i < 90; i++) {
    const side = i % 2 ? 1 : -1;
    const [x, z] = [side * (2 + ((i * 7.3) % 7)), -11 + ((i * 3.7) % 19)];
    scene.add(limb([x, 0, z], [x + Math.sin(i) * 0.15, 0.4 + (i % 5) * 0.13, z], 0.012, '#4c5638'));
  }
  const moon = new T.DirectionalLight('#9db8d8', 1.5);
  moon.position.set(4, 7, 5);
  const search = new T.SpotLight('#fff3d2', 420, 34, 0.16, 0.5, 1.3);
  search.position.set(-6, 6, -12.5);
  const face = new T.PointLight('#a9c4e4', 3, 5, 1.6);
  scene.add(moon, search, search.target, face, new T.HemisphereLight('#7089a5', '#20231a', 1.1));
  const runner = makePerson({ ...AGENTS[0], pose: 'stand', handset: chase });
  scene.add(runner);
  const van = makeVan();
  const beam = new T.SpotLight('#ffe9c2', 0, 22, 0.6, 0.6, 1.2);
  beam.position.set(0, 1.1, 1.9);
  beam.target.position.set(0.4, 0.8, 8);
  van.add(beam, beam.target);
  van.visible = false;
  const guards = [GUARD, { ...GUARD, top: '#363c42', wear: 'jacket', shirt: '#6b6a62', tall: 0.97, build: 1.12 }].map((look) => {
    const p = makePerson({ ...look, pose: 'stand', gun: false });
    p.visible = false;
    return p;
  });
  if (chase) scene.add(van, ...guards);
  const camera = director({
    far: [[1.6, 1.3, 3.2], [1.5, 1.4, 4.2], [0, 1.1, -5], 50],
    near: [[0.5, 1.5, 5.2], [0.4, 1.5, 5.6], [0, 1.45, 1], 36],
    call: [[-0.75, 1.5, 4.2], [-0.6, 1.52, 3.9], [0.06, 1.45, 2.5], 36, true],
    lights: [[1.7, 0.9, 6.0], [1.5, 1.0, 5.6], [-0.35, 1.05, 0.5], 48],
  }, 'far');
  let run = 0;
  const state = { call: 0, chase: false, drive: 0, seize: false, grip: 0, drag: false, pull: 0 };
  return {
    scene,
    cut: camera.cut,
    /** 휴대폰을 든다. */
    call() { state.call = 1; },
    /** 승합차가 전조등을 켜고 뒤에서 달려온다. */
    chase() { [state.chase, van.visible] = [true, true]; },
    /** 경비 둘이 내려 양쪽에서 붙잡는다. */
    seize() {
      state.seize = true;
      state.call = 0;
      guards.forEach((p) => { p.visible = true; });
    },
    /** 차로 끌고 간다. */
    drag() { state.drag = true; },
    update(t, dt, view, calm) {
      run = Math.min(1, run + dt / 9);
      if (state.chase) state.drive = Math.min(1, state.drive + dt / 2.1);
      if (state.seize) state.grip = Math.min(1, state.grip + dt / 1.1);
      if (state.drag) state.pull = Math.min(1, state.pull + dt / 3.2);
      const moving = run < 1;
      const back = state.pull * 2.1;
      runner.position.set(Math.sin(t * 1.3) * (moving ? 0.12 : 0.02), moving ? Math.abs(Math.sin(t * 9)) * 0.035 : 0, -9 + run * 11.5 - back);
      runner.animate(t * (moving ? 1.8 : 1), dt, { fear: 0.9, walk: moving ? 1.5 : state.drag ? 0.9 : 0, aim: state.call * 1.12, gaze: moving || state.call ? 0 : state.chase ? 1.1 * (1 - state.grip) : 0.5 });
      const ease = 1 - (1 - state.drive) ** 2;
      van.position.set(-0.75, 0, -11 + ease * 8.6);
      beam.intensity = state.chase ? 130 : 0;
      guards.forEach((p, i) => {
        const s = i ? 1 : -1;
        p.position.set(s * (1.25 - state.grip * 0.77) + (i ? 0.1 : 0), 0, 0.1 + state.grip * 2.2 - back);
        p.rotation.y = -s * 0.75 * state.grip;
        p.animate(t + i * 2, dt, { doubt: 0.9, walk: state.seize && (state.grip < 1 || state.drag) ? 1.3 : 0, aim: state.grip * 0.62 });
      });
      face.position.copy(runner.position).add(new T.Vector3(0.7, 1.7, 1.4));
      search.target.position.set(Math.sin(t * 0.6) * 5, 0, -6 + Math.cos(t * 0.45) * 3);
      camera.move(view, dt, calm);
    },
  };
}

/** 인천공항 입국장 */
export function makeAirport(count) {
  const scene = new T.Scene();
  scene.background = new T.Color('#c9d3d8');
  scene.fog = new T.Fog('#d3dbdf', 9, 26);
  const floor = plane(24, 24, mat('#b9bfc0', { roughness: 0.25 }), 0, 0, 0);
  floor.rotation.x = -Math.PI / 2;
  const wall = plane(24, 5, mat('#dfe4e5', { roughness: 0.8 }), 0, 2.5, -4);
  const sign = canvasPlane(5.4, 0.9, (c, w, h) => {
    c.fillStyle = '#14395c';
    c.fillRect(0, 0, w, h);
    write(c, '입국장', w * 0.05, h * 0.5, h * 0.5, '#ffffff', 800);
    write(c, 'ARRIVALS', w * 0.33, h * 0.5, h * 0.36, '#cfe0ee', 600);
    write(c, 'KOREA', w * 0.95, h * 0.5, h * 0.4, '#ffd24a', 800, 'right');
  }, { lit: true, px: 1024 });
  sign.position.set(0, 3.1, -3.9);
  const welcome = canvasPlane(3.2, 0.5, (c, w, h) => {
    c.fillStyle = '#eef2f3';
    c.fillRect(0, 0, w, h);
    write(c, '대한민국에 오신 것을 환영합니다', w / 2, h / 2, h * 0.42, '#24445f', 700, 'center');
  }, { lit: true, px: 1024 });
  welcome.position.set(0, 2.42, -3.9);
  scene.add(floor, wall, sign, welcome, plane(2.8, 2.15, mat('#5e7480', { roughness: 0.2 }), 0, 1.08, -3.95));
  for (const x of [-5, 5]) scene.add(cyl(0.32, 0.32, 5, mat('#e7eaea', { roughness: 0.5 }), x, 2.5, -1.5));
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    scene.add(cyl(0.025, 0.025, 0.95, '#7f888c', s * 2.3, 0.48, -2.6 + i * 1.3), ball(0.04, '#7f888c', s * 2.3, 0.97, -2.6 + i * 1.3));
    if (i < 3) scene.add(limb([s * 2.3, 0.88, -2.6 + i * 1.3], [s * 2.3, 0.88, -1.3 + i * 1.3], 0.02, '#1f4e7a'));
  }
  const sun = new T.DirectionalLight('#fff4e0', 2.2);
  sun.position.set(3.5, 6, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.0008;
  scene.add(sun, new T.HemisphereLight('#ffffff', '#9aa4a8', 1.6));

  const agents = Array.from({ length: count }, (_, i) => {
    const p = makePerson({ ...AGENTS[i], pose: 'stand' });
    scene.add(p);
    return p;
  });
  const cop = officer(OFFICERS[1], '경찰');
  cop.position.set(1.75, 0, 1.0);
  cop.rotation.y = -1.1;
  const mother = makePerson({ ...MOTHER, pose: 'stand' });
  mother.position.set(-1.75, 0, 1.3);
  mother.rotation.y = 1.5;
  scene.add(cop, mother);
  const camera = director({
    hall: [[1.2, 1.7, 6.4], [0.8, 1.6, 5.4], [0, 1.45, -1], 52],
    close: [[0.7, 1.55, 4.3], [0.5, 1.55, 4.0], [-0.1, 1.45, 1], 40],
  }, 'hall');
  let walked = 0;
  return {
    scene,
    cut: camera.cut,
    update(t, dt, view, calm) {
      walked = Math.min(1, walked + dt / 6);
      agents.forEach((p, i) => {
        p.position.set((i - (count - 1) / 2) * 0.62, 0, -3.4 + walked * 4.4 - (i % 2) * 0.35);
        p.animate(t + i * 0.4, dt, { fear: 0.35 * (1 - walked), walk: walked < 1 ? 0.8 : 0, gaze: walked < 1 ? 0 : -0.45 });
      });
      cop.animate(t, dt, { gaze: 0.2 });
      mother.animate(t + 3, dt, { fear: 0.5 });
      camera.move(view, dt, calm, (count - 1) * 0.05);
    },
  };
}
