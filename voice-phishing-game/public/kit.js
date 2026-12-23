// 3D 장면을 조립하는 도구: 기본 도형, 화면 텍스처, 사람
import * as T from './vendor/three.module.js';
export { T };

const cache = new Map();
export function mat(color, options = {}) {
  const key = color + JSON.stringify(options);
  if (!cache.has(key)) cache.set(key, new T.MeshStandardMaterial({ color, roughness: 0.8, ...options }));
  return cache.get(key);
}
export const glow = (color, power = 1) => mat(color, { emissive: color, emissiveIntensity: power });

function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geometry, typeof material === 'object' ? material : mat(material));
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** 모서리를 살짝 깎은 상자. (x, y, z)는 중심 */
export function box(w, h, d, material, x, y, z, bevel = 0.008) {
  if (Math.min(w, h, d) < bevel * 3) return mesh(new T.BoxGeometry(w, h, d), material, x, y, z);
  const [a, b] = [w / 2 - bevel, h / 2 - bevel];
  const shape = new T.Shape([new T.Vector2(-a, -b), new T.Vector2(a, -b), new T.Vector2(a, b), new T.Vector2(-a, b)]);
  const geometry = new T.ExtrudeGeometry(shape, { depth: d - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2 });
  geometry.translate(0, 0, -d / 2 + bevel);
  return mesh(geometry, material, x, y, z);
}
export const cyl = (top, bottom, h, material, x, y, z, sides = 24) => mesh(new T.CylinderGeometry(top, bottom, h, sides), material, x, y, z);
export const ball = (r, material, x, y, z) => mesh(new T.SphereGeometry(r, 24, 18), material, x, y, z);
export const plane = (w, h, material, x, y, z) => mesh(new T.PlaneGeometry(w, h), material, x, y, z);

const UP = new T.Vector3(0, 1, 0);
/** 두 점을 잇는 둥근 막대 */
export function limb(from, to, r, material) {
  const a = new T.Vector3(...from);
  const b = new T.Vector3(...to);
  const m = mesh(new T.CapsuleGeometry(r, a.distanceTo(b), 6, 14), material);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(UP, b.sub(a).normalize());
  return m;
}
export function group(parts, x = 0, y = 0, z = 0, turn = 0) {
  const g = new T.Group();
  if (parts.length) g.add(...parts);
  g.position.set(x, y, z);
  g.rotation.y = turn;
  return g;
}

/** 그림을 그려 넣는 평면. lit이면 스스로 빛나는 화면이 된다. */
export function canvasPlane(w, h, draw, { lit = false, px = 512 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = px;
  canvas.height = Math.round((px * h) / w);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  const material = lit ? new T.MeshBasicMaterial({ map: texture }) : new T.MeshStandardMaterial({ map: texture, roughness: 0.9 });
  const m = mesh(new T.PlaneGeometry(w, h), material);
  m.castShadow = false;
  m.redraw = (next = draw) => {
    const c = canvas.getContext('2d');
    c.clearRect(0, 0, canvas.width, canvas.height);
    next(c, canvas.width, canvas.height);
    texture.needsUpdate = true;
  };
  m.redraw();
  return m;
}
export const FONT = '"Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
export function write(c, text, x, y, size, color = '#222', weight = 700, align = 'left') {
  c.font = `${weight} ${size}px ${FONT}`;
  c.fillStyle = color;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillText(text, x, y);
}

/** 따로 그린 그림을 한 번만 흐려서 얹는다. 획마다 흐리면 로딩이 느려진다. */
function blurred(target, blur, draw) {
  const { width, height } = target.canvas;
  const sheet = document.createElement('canvas');
  [sheet.width, sheet.height] = [width, height];
  draw(sheet.getContext('2d'));
  target.filter = `blur(${blur}px)`;
  target.drawImage(sheet, 0, 0);
  target.filter = 'none';
}

/** 얼룩덜룩한 벽·바닥 재질 */
export function grime(color, { repeat = [2, 2], spots = 900, dark = 0.1, lines = 0, roughness = 0.95 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const c = canvas.getContext('2d');
  c.fillStyle = color;
  c.fillRect(0, 0, 512, 512);
  blurred(c, 7, (p) => {
    for (let i = 0; i < spots; i++) {
      p.fillStyle = Math.random() < 0.6 ? `rgba(0,0,0,${Math.random() * dark})` : `rgba(255,255,255,${Math.random() * dark * 0.6})`;
      p.beginPath();
      p.arc(Math.random() * 512, Math.random() * 512, Math.random() ** 3 * 46 + 1, 0, 7);
      p.fill();
    }
  });
  if (lines) {
    c.strokeStyle = 'rgba(0,0,0,.35)';
    c.lineWidth = 2;
    for (let i = 0; i <= lines; i++) {
      const p = (i * 512) / lines;
      c.strokeRect(0, p, 512, 0);
      if (lines > 3) c.strokeRect(p, 0, 0, 512);
    }
  }
  const map = new T.CanvasTexture(canvas);
  map.wrapS = map.wrapT = T.MirroredRepeatWrapping; // 이음매가 보이지 않게
  map.repeat.set(...repeat);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshStandardMaterial({ map, roughness });
}

// ───────────── 사람 ─────────────

const bump = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);
const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** 공 모양을 눌러 두상을 빚는다. x, y, z는 -1~1 */
function headPoint(x, y, z, { jaw = 0.34, chin = 1, cheek = 1, nose = [1, 1], lip = [1, 1] }) {
  // 정수리는 뾰족하지 않게 둥글린다.
  const narrow = y < 0 ? 1 - jaw * Math.pow(-y, 1.6) : Math.pow(Math.max(0.02, 1 - y * y), -0.11) * (1 - 0.04 * y);
  let px = x * 0.077 * narrow * (1 + 0.035 * (cheek - 1) * bump(0, y, 0, -0.12, 1, 0.22));
  const py = y * 0.118;
  let pz = z * (z < 0 ? 0.102 : 0.09) * (y > 0 ? narrow : 1);
  const [nw, nh] = nose;
  if (z > 0) {
    pz -= 0.007 * smooth(0.5, 1, z);
    pz += 0.006 * bump(x, y, 0, 0.3, 0.6, 0.12); // 눈썹뼈
    pz -= 0.013 * (bump(x, y, 0.4, 0.1, 0.2, 0.13) + bump(x, y, -0.4, 0.1, 0.2, 0.13)); // 눈구멍
    pz += 0.012 * nh * bump(x, y, 0.01, 0.02, 0.09 * nw, 0.2) + 0.021 * nh * bump(x, y, 0.01, -0.17, 0.12 * nw, 0.1); // 콧대와 코끝
    pz += 0.008 * nw * (bump(x, y, 0.16 * nw, -0.21, 0.08, 0.07) + bump(x, y, -0.16 * nw, -0.21, 0.08, 0.07)); // 콧볼
    pz += 0.005 * cheek * (bump(x, y, 0.5, -0.12, 0.2, 0.2) + bump(x, y, -0.5, -0.12, 0.2, 0.2)); // 광대
    pz -= 0.004 * Math.max(0, cheek - 0.6) * (bump(x, y, 0.5, -0.5, 0.18, 0.18) + bump(x, y, -0.5, -0.5, 0.18, 0.18)); // 볼이 꺼진 정도
    pz += 0.008 * bump(x, y, 0, -0.48, 0.3 * lip[0], 0.14); // 입 주변
    pz -= 0.004 * bump(x, y, 0, -0.68, 0.3, 0.06); // 아랫입술 밑
    pz += 0.014 * bump(x, y, 0, -0.86, 0.35 * chin, 0.16); // 턱
  }
  return [px, py, pz];
}

const shade = (color, k) => new T.Color(color).multiplyScalar(k).getStyle();
const near = (list, value) => list.some(([x, y, r]) => Math.hypot(value[0] - x, value[1] - y) < r);

/** 피부 결, 홍조, 주름, 점, 수염을 그린 얼굴 재질 */
const paints = new Map();
function facePaint(look) {
  const key = JSON.stringify({ ...look, pose: 0, gun: 0 });
  if (!paints.has(key)) paints.set(key, paintFace(look));
  return paints.get(key);
}
function paintFace({ skin, hair, age = 40, tired = 0.5, stubble = 0, mustache = false, moles = [], freckles = false, spots = false, scar, nose = [1, 1] }) {
  const [W, H] = [1024, 1024];
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [W, H];
  const page = canvas.getContext('2d');
  let c = page;
  const soft = (blur, draw) => blurred(page, blur, (sheet) => { c = sheet; draw(); c = page; });
  // 얼굴 좌표(-1~1)를 공의 펼친 그림 좌표로 바꾼다.
  const at = (x, y) => {
    const tilt = Math.acos(T.MathUtils.clamp(y, -1, 1));
    return [(Math.acos(T.MathUtils.clamp(-x / Math.max(0.05, Math.sin(tilt)), -1, 1)) / (Math.PI * 2)) * W, (tilt / Math.PI) * H];
  };
  const dot = (x, y, r, color, squash = 1) => {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(...at(x, y), r * 0.55, r * squash, 0, 0, 7);
    c.fill();
  };
  const line = (points, width, color) => {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.lineCap = 'round';
    c.beginPath();
    const p = points.map(([x, y]) => at(x, y));
    c.moveTo(...p[0]);
    if (p.length > 2) c.quadraticCurveTo(...p[1], ...p[2]);
    else c.lineTo(...p[1]);
    c.stroke();
  };
  c.fillStyle = skin;
  c.fillRect(0, 0, W, H);
  soft(9, () => {
    for (let i = 0; i < 420; i++) {
      c.fillStyle = ['rgba(150,60,40,.07)', 'rgba(255,225,190,.07)', 'rgba(90,60,40,.06)'][i % 3];
      c.beginPath();
      c.arc(Math.random() * W, Math.random() * H, 6 + Math.random() * 26, 0, 7);
      c.fill();
    }
  });
  soft(16, () => {
    for (const s of [-1, 1]) {
      dot(s * 0.5, -0.14, 58, 'rgba(190,70,50,.13)');
      dot(s * 0.38, 0.1, 40, `rgba(80,40,40,${0.12 + tired * 0.16})`, 0.7);
    }
    dot(0, -0.18, 34, 'rgba(190,70,50,.16)');
    dot(0, 0.75, 120, 'rgba(255,235,205,.1)');
    if (stubble || mustache) for (const x of [-0.45, -0.2, 0, 0.2, 0.45]) dot(x, -0.72, 60, `rgba(50,50,58,${stubble * 0.26})`);
  });
  soft(2.5, () => {
    const crease = `rgba(70,30,18,${0.16 + Math.max(0, age - 35) * 0.012})`;
    const light = 'rgba(255,225,195,.16)';
    for (const s of [-1, 1]) {
      if (tired > 0.3) line([[s * 0.24, 0.0], [s * 0.4, -0.08], [s * 0.54, 0.02]], 3 + tired * 2, `rgba(70,30,30,${0.18 + tired * 0.2})`);
      if (age > 36) {
        line([[s * 0.2 * nose[0], -0.2], [s * 0.36, -0.33], [s * 0.36, -0.52]], 4, crease);
        line([[s * 0.23 * nose[0], -0.2], [s * 0.39, -0.33], [s * 0.39, -0.52]], 3, light);
      }
      if (age > 44) for (const k of [-1, 0, 1]) line([[s * 0.62, 0.1 + k * 0.02], [s * 0.74, 0.1 + k * 0.07]], 2.5, crease);
      if (age > 50) line([[s * 0.3, -0.6], [s * 0.33, -0.7], [s * 0.3, -0.78]], 3, crease);
    }
    if (age > 40) for (const y of age > 50 ? [0.42, 0.5, 0.58] : [0.46, 0.55]) line([[-0.36, y], [0, y + 0.03 + Math.random() * 0.02], [0.36, y]], 3, crease);
    if (age > 38) for (const s of [-1, 1]) line([[s * 0.05, 0.24], [s * 0.04, 0.34]], 3, crease);
  });
  soft(1, () => {
    if (scar) {
      line(scar, 6, 'rgba(235,175,155,.85)');
      line(scar, 2, 'rgba(120,45,40,.65)');
    }
    if (freckles) for (let i = 0; i < 80; i++) dot((Math.random() - 0.5) * 1.1, -0.1 + (Math.random() - 0.5) * 0.26, 2 + Math.random() * 2.5, 'rgba(140,75,45,.45)');
    if (spots) for (let i = 0; i < 9; i++) dot((Math.random() < 0.5 ? -1 : 1) * (0.45 + Math.random() * 0.35), -0.2 + Math.random() * 0.8, 5 + Math.random() * 8, 'rgba(110,65,40,.32)');
    for (const [x, y] of moles) dot(x, y, 6, 'rgba(50,25,18,.9)');
    // 콧구멍
    for (const s of [-1, 1]) dot(s * 0.085 * nose[0], -0.275, 9, 'rgba(50,18,14,.8)', 0.6);
  });
  // 수염 한 올씩
  const root = new T.Color(hair).lerp(new T.Color('#2a2a30'), 0.4).getStyle().replace('rgb', 'rgba').replace(')', ',.34)');
  for (let i = 0; i < 9000; i++) {
    const [x, y] = [(Math.random() - 0.5) * 1.5, -0.24 - Math.random() * 0.72];
    const lipZone = near([[0, -0.49, 0.13], [0.13, -0.49, 0.1], [-0.13, -0.49, 0.1]], [x, y]);
    const tash = mustache && Math.abs(x) < 0.32 && y < -0.3 && y > -0.42;
    const area = y < -0.42 - Math.abs(x) * -0.12 && Math.abs(x) < 0.72 && Math.hypot(x, y) < 0.98;
    if (lipZone || !(tash || (area && Math.random() < stubble))) continue;
    c.fillStyle = root;
    c.fillRect(...at(x, y), 1.5, tash ? 6 : 2.4);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return new T.MeshStandardMaterial({ map, roughness: 0.58 });
}

function sculpt(material, warp, detail = 1) {
  const geometry = new T.SphereGeometry(1, 80 * detail, 64 * detail);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...warp(p.getX(i), p.getY(i), p.getZ(i)));
  geometry.computeVertexNormals();
  return mesh(geometry, material);
}

// 머리 모양: front 이마 선, side 옆선, thick 두께
const HAIR = {
  short: { front: () => 0.56 },
  part: { front: (x) => 0.5 + 0.16 * smooth(-0.5, 0.35, -x) * smooth(-0.2, 0.2, 0.55 - Math.abs(x)), thick: 0.015 },
  buzz: { front: () => 0.57, thick: 0.0045 },
  fringe: { front: (x) => 0.37 + 0.05 * Math.sin(x * 17) + 0.05 * Math.sin(x * 7 + 1), thick: 0.019, side: -0.25 },
  receding: { front: (x) => 0.76 - 0.12 * bump(x, 0, 0, 0, 0.16, 1), thick: 0.007, side: -0.36 },
  curly: { front: (x) => 0.53 + 0.02 * Math.sin(x * 30), thick: 0.011, curl: 0.006, side: -0.2 },
  perm: { front: (x) => 0.54 - 0.1 * Math.abs(x), thick: 0.024, curl: 0.008, side: -0.72, long: true },
  bangs: { front: (x) => 0.31 + 0.02 * Math.sin(x * 40), thick: 0.019, side: -0.95, long: true },
  bob: { front: () => 0.56, thick: 0.017, side: -0.95, long: true },
  bun: { front: (x) => 0.58 - 0.08 * Math.abs(x), thick: 0.009, side: -0.3 },
  long: { front: (x) => 0.56 - 0.12 * Math.abs(x - 0.25), thick: 0.017, side: -0.95, long: true },
};

function makeHead(look) {
  const { skin, hair, hairStyle = 'short', jaw = 0.34, age = 40, glasses = false, mustache = false, wide = 1, tall = 1, eye: eyeShape = [1, 0, 0], brow: browSize = 1, lip = [1, 1], lipColor, nose = [1, 1] } = look;
  const head = new T.Group();
  head.scale.set(wide, tall, 1);
  const skinMat = mat(skin, { roughness: 0.62 });
  const hairMat = mat(hair, { roughness: 0.62 });
  head.add(sculpt(facePaint(look), (x, y, z) => headPoint(x, y, z, look)));

  const style = HAIR[hairStyle];
  head.add(
    sculpt(hairMat, (x, y, z) => {
      const [px, py, pz] = headPoint(x, y, z, { ...look, jaw: jaw * (style.long ? 0.4 : 1), nose: [1, 0] });
      const line = T.MathUtils.lerp(style.side ?? -0.42, style.front(x), smooth(-0.15, 0.45, z));
      const strand = (0.0016 * Math.sin(x * 70 + y * 14) + 0.0012 * Math.sin(z * 55)) * smooth(-0.75, 0.1, y);
      const curl = (style.curl ?? 0) * (Math.sin(x * 23 + y * 6) + Math.sin(y * 21 + z * 7) + Math.sin(z * 23 + x * 5)) * 0.5;
      const grow = T.MathUtils.lerp(-0.012, (style.thick ?? 0.011) + strand + curl, smooth(line - 0.05, line + 0.06, y));
      return [px + x * grow, py + y * grow, pz + z * grow];
    }),
  );
  if (hairStyle === 'long') {
    const back = ball(0.088, hairMat, 0, -0.1, -0.052);
    back.scale.set(1.02, 1.75, 0.52);
    head.add(back);
    for (const s of [-1, 1]) {
      const lock = ball(0.026, hairMat, s * 0.079, -0.085, 0.004);
      lock.scale.set(0.62, 4.6, 1.5);
      head.add(lock);
    }
  }
  if (hairStyle === 'bun') head.add(ball(0.04, hairMat, 0, 0.085, -0.095));

  const face = { lids: [], brows: [], eyes: [], lid: eyeShape[1] };
  const [eyeWide, , apart] = eyeShape;
  for (const s of [-1, 1]) {
    const ex = s * (0.0305 + apart * 0.1);
    const eye = group([ball(0.0125, mat('#ddd5cb', { roughness: 0.3 }))], ex, 0.012, 0.0625);
    // 눈동자는 눈알에 덮인 얇은 껍질로 만들어 어느 각도에서나 채워져 보인다.
    const cap = (r, spread, color) => {
      const m = mesh(new T.SphereGeometry(r, 24, 8, 0, Math.PI * 2, 0, spread), mat(color, { roughness: 0.35 }));
      m.rotation.x = Math.PI / 2;
      return m;
    };
    eye.add(cap(0.0128, 0.6, '#2c1a11'), cap(0.0131, 0.3, '#080606'), ball(0.0011, glow('#ffffff', 0.8), 0.0028, 0.0036, 0.0125));
    const lid = mesh(new T.SphereGeometry(0.0142, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), skinMat, ex, 0.012, 0.0624);
    const low = mesh(new T.SphereGeometry(0.0139, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), skinMat, ex, 0.012, 0.0622);
    low.rotation.x = Math.PI + 0.46;
    for (const part of [eye, lid, low]) part.scale.x = 1.22 * eyeWide;
    // 속눈썹 선
    const lash = mesh(new T.TorusGeometry(0.0141, 0.0007, 6, 24, Math.PI), '#17100d');
    lash.rotation.x = Math.PI / 2;
    lid.add(lash);
    const thick = 0.0021 * browSize * (age > 50 ? 1.1 : 1);
    const brow = group([limb([-s * 0.012, -0.0012, 0.0008], [s * 0.004, 0.0014, 0], thick, hairMat), limb([s * 0.004, 0.0014, 0], [s * 0.017, -0.0016, -0.0055], thick * 0.62, hairMat)], s * 0.031, 0.035, 0.083);
    brow.children.forEach((b) => { b.castShadow = false; });
    const ear = ball(0.02, skinMat, s * 0.078, 0, -0.008);
    ear.scale.set(0.35, 1.25, 0.75);
    head.add(eye, lid, low, brow, ear);
    face.lids.push(lid);
    face.brows.push(brow);
    face.eyes.push(eye);
    if (glasses) {
      const rim = mesh(new T.TorusGeometry(0.021, 0.0014, 8, 28), mat('#17181b', { metalness: 0.5, roughness: 0.3 }), s * 0.031, 0.01, 0.091);
      rim.scale.y = 0.8;
      head.add(rim, limb([s * 0.052, 0.014, 0.088], [s * 0.079, 0.012, -0.004], 0.0013, '#17181b'));
    }
  }
  if (glasses) head.add(limb([-0.01, 0.014, 0.0935], [0.01, 0.014, 0.0935], 0.0013, '#17181b'));

  const lipMat = mat(lipColor ?? new T.Color(skin).multiply(new T.Color('#d8a097')).getStyle(), { roughness: 0.48 });
  const [lw, lh] = lip;
  const inside = ball(0.017, '#2b0f0d', 0, -0.0565, 0.0795);
  inside.scale.set(0.9 * lw, 0.1, 0.55);
  // 윗입술은 산이 둘인 M자, 아랫입술은 도톰한 하나
  const upper = group([-1, 1].map((s) => {
    const half = ball(0.01, lipMat, s * 0.0068 * lw, 0, 0);
    half.scale.set(1.05 * lw, 0.27 * lh, 0.42);
    half.rotation.set(0, s * 0.32, -s * 0.12);
    return half;
  }), 0, -0.0532, 0.0892);
  const lower = ball(0.0125, lipMat, 0, -0.0595, 0.0885);
  lower.scale.set(1.02 * lw, 0.3 * lh, 0.42);
  head.add(inside, upper, lower);
  if (mustache) {
    for (const s of [-1, 1]) {
      const half = limb([s * 0.002, -0.0445, 0.0955], [s * 0.021, -0.05, 0.087], 0.0032, hairMat);
      head.add(half);
    }
  }
  Object.assign(face, { inside, lower });
  return { head, face };
}

/**
 * 사람. pose: 'phone'(앉아서 통화), 'type'(앉아서 타자), 'stand'(서서 걷기)
 * 앉은 사람의 기준점은 의자 높이의 골반, 선 사람은 발바닥이다.
 */
export function makePerson(look) {
  const { pose = 'phone', skin = '#d3a384', top = '#3b4250', pants = '#23262e', shirt, wear, chain, build = 1 } = look;
  const root = new T.Group();
  const body = new T.Group();
  const cloth = mat(top, { roughness: 0.95 });
  const skinMat = mat(skin, { roughness: 0.62 });
  root.add(body);

  // 어깨가 넓고 허리가 좁은 상체
  const torsoPoint = (x, y, z, out = 0) => {
    const shoulders = smooth(-1, 0.75, y);
    const w = T.MathUtils.lerp(0.15 * build, 0.178 * (build * 0.4 + 0.6), shoulders) + out;
    // 공을 상자 쪽으로 부풀려 몸통처럼 만든다.
    const ring = Math.pow(Math.max(1e-4, 1 - y * y), -0.32);
    const wrinkle = 0.0035 * Math.sin(y * 21 + x * 5) * (1 - smooth(-0.7, 0.2, y));
    return [x * ring * w + wrinkle, Math.sign(y) * Math.pow(Math.abs(y), 0.8) * (0.275 + out), z * ring * (0.1 + out + 0.15 * (build - 1) * bump(0, y, 0, -0.4, 1, 0.55)) + wrinkle];
  };
  const torso = sculpt(cloth, (x, y, z) => torsoPoint(x, y, z));
  /** 몸통 위에 덧입힌 옷. where가 0보다 큰 곳만 겉으로 나온다. */
  const layer = (color, where, out = 0.006) => {
    const part = sculpt(mat(color, { roughness: 0.9 }), (x, y, z) => torsoPoint(x, y, z, T.MathUtils.lerp(-0.012, out, smooth(-0.05, 0.05, where(x, y, z)))), 2);
    part.position.y = 0.27;
    body.add(part);
  };
  torso.position.y = 0.27;
  body.add(torso, limb([-0.05, 0.515, -0.012], [-0.172, 0.468, -0.004], 0.046, cloth), limb([0.05, 0.515, -0.012], [0.172, 0.468, -0.004], 0.046, cloth), cyl(0.045, 0.054, 0.13, skinMat, 0, 0.565, -0.008));
  const collar = mesh(new T.TorusGeometry(0.056, 0.0075, 10, 32), mat(shirt ?? top), 0, 0.532, 0.004);
  collar.rotation.x = Math.PI / 2 - 0.3;
  body.add(collar);
  const front = (y) => 0.1 * Math.pow(1 - Math.min(0.98, (Math.abs(y - 0.27) / 0.275) ** 1.25) ** 2, 0.18) + 0.15 * (build - 1) * bump(0, (y - 0.27) / 0.275, 0, -0.4, 1, 0.55);
  const buttons = (color, out) => { for (const y of [0.44, 0.36, 0.28, 0.2]) body.add(ball(0.006, color, 0, y, front(y) + out)); };
  if (wear === 'hoodie') {
    const hood = mesh(new T.TorusGeometry(0.075, 0.03, 12, 32), cloth, 0, 0.525, -0.028);
    hood.rotation.x = Math.PI / 2 - 0.42;
    hood.scale.set(1.05, 1, 0.9);
    body.add(hood);
    for (const s of [-1, 1]) body.add(limb([s * 0.03, 0.49, front(0.49) + 0.012], [s * 0.036, 0.4, front(0.4) + 0.006], 0.003, '#d8d4ca'));
    layer(shade(top, 0.82), (x, y, z) => Math.min(z, 0.55 - Math.abs(x), -0.3 - y, y + 0.78));
  } else if (wear === 'collar') {
    for (const s of [-1, 1]) {
      const flap = box(0.055, 0.03, 0.008, mat(shirt ?? shade(top, 1.35)), s * 0.034, 0.522, 0.056, 0.003);
      flap.rotation.set(-0.5, s * 0.5, s * -0.6);
      body.add(flap);
    }
    buttons('#e2ddd0', 0.002);
  } else if (wear === 'cardigan' || wear === 'jacket') {
    const open = wear === 'jacket' ? 0.34 : 0.2;
    layer(shirt, (x, y, z) => Math.min(z, 0.55 - Math.abs(x)), 0.003);
    layer(top, (x, y, z) => Math.max(-z, Math.abs(x) - open * (0.35 + 0.65 * smooth(-0.5, 0.8, y))), 0.011);
    if (wear === 'cardigan') buttons('#efe6d6', 0.004);
  } else if (wear === 'apron') {
    layer(shirt, (x, y, z) => Math.min(z - 0.1, T.MathUtils.lerp(0.86, 0.42, smooth(0.1, 0.35, y)) - Math.abs(x), 0.62 - y), 0.008);
    for (const s of [-1, 1]) body.add(limb([s * 0.07, 0.415, front(0.41) + 0.004], [s * 0.06, 0.525, 0.03], 0.006, shirt));
  } else if (wear === 'print') {
    layer('#e3d3ae', (x, y, z) => Math.min(z - 0.3, 0.36 - Math.hypot(x, (y - 0.15) * 1.1)), 0.0025);
  } else if (wear === 'vest' || wear === 'police') {
    layer(wear === 'vest' ? '#2f3328' : '#10151f', (x, y) => Math.min(y + 0.72, 0.8 - y, 0.86 - Math.abs(x)), 0.013);
    for (const s of [-1, 1]) for (const y of [0.17, 0.27]) body.add(box(0.075, 0.07, 0.025, mat(wear === 'vest' ? '#3a3f31' : '#171d29'), s * 0.055, y, front(y) + 0.018, 0.004));
  }
  if (chain) {
    const gold = mesh(new T.TorusGeometry(0.062, 0.0032, 8, 40), mat('#c79a3a', { metalness: 0.8, roughness: 0.3 }), 0, 0.505, 0.028);
    gold.rotation.x = Math.PI / 2 - 0.75;
    body.add(gold);
  }

  const { head, face } = makeHead(look);
  const neck = group([head], 0, 0.582, 0.006);
  head.position.y = 0.095;
  body.add(neck);

  const arm = (shoulder, elbow, hand) => {
    const at = (k) => elbow.map((v, i) => v + (hand[i] - v) * k);
    const tip = at(1.2);
    const palm = ball(0.036, skinMat, ...hand);
    palm.scale.set(0.85, 1.05, 0.75);
    const fingers = [-1, 0, 1].map((f) => limb([hand[0] + f * 0.015, hand[1], hand[2]], [tip[0] + f * 0.018, tip[1], tip[2]], 0.0095, skinMat));
    return group([limb(shoulder, elbow, 0.045, cloth), limb(elbow, at(0.78), 0.036, cloth), limb(at(0.8), hand, 0.024, skinMat), palm, ...fingers]);
  };
  const legs = [];
  let fallen;
  if (pose === 'phone') {
    body.add(arm([-0.19, 0.46, 0], [-0.265, 0.27, 0.16], [-0.125, 0.635, 0.05]));
    const phone = box(0.016, 0.15, 0.074, mat('#0d0e11', { roughness: 0.25 }), -0.094, 0.675, 0.035, 0.004);
    phone.rotation.set(0.35, 0, 0.14);
    phone.add(plane(0.062, 0.135, glow('#6f93b8', 0.5), 0.009, 0, 0));
    phone.children[0].rotation.y = Math.PI / 2;
    body.add(phone, arm([0.19, 0.46, 0], [0.25, 0.2, 0.08], [0.13, 0.135, 0.3]));
  } else if (pose === 'type') {
    for (const s of [-1, 1]) body.add(arm([s * 0.19, 0.46, 0], [s * 0.25, 0.22, 0.1], [s * 0.1, 0.27, 0.36]));
    const band = mesh(new T.TorusGeometry(0.092, 0.006, 8, 24, Math.PI), '#15161a', 0, 0.7, -0.005);
    body.add(band, limb([0.09, 0.675, 0.02], [0.045, 0.63, 0.1], 0.004, '#15161a'), ball(0.022, '#15161a', 0.088, 0.695, 0), ball(0.022, '#15161a', -0.088, 0.695, 0));
  }

  if (pose === 'stand') {
    body.position.y = 0.9;
    for (const s of [-1, 1]) {
      const a = group([limb([0, 0, 0], [s * 0.04, -0.27, 0.01], 0.044, cloth), limb([s * 0.04, -0.27, 0.01], [s * 0.035, -0.5, 0.06], 0.035, cloth), ball(0.037, skinMat, s * 0.035, -0.55, 0.07)], s * 0.2, 0.46, 0);
      const l = group([limb([0, 0, 0], [0, -0.43, 0.01], 0.075, pants), limb([0, -0.43, 0.01], [0, -0.8, -0.01], 0.054, pants), box(0.085, 0.07, 0.25, '#141414', 0, -0.865, 0.045)], s * 0.09, 0, 0);
      if (look.gun && s === 1) {
        const steel = mat('#15161a', { roughness: 0.35, metalness: 0.6 });
        root.gun = group([box(0.026, 0.2, 0.034, steel, 0.035, -0.66, 0.125, 0.004), box(0.024, 0.045, 0.1, steel, 0.035, -0.585, 0.075, 0.004)]);
        a.add(root.gun);
      }
      if (look.handset && s === 1) a.add(group([box(0.07, 0.012, 0.145, mat('#0d0e11', { roughness: 0.25 }), 0.03, -0.6, 0.11, 0.004), box(0.062, 0.004, 0.13, glow('#a9cdf2', 1.6), 0.03, -0.592, 0.11, 0.001)]));
      if (look.baton && s === 1) a.add(limb([0.035, -0.57, -0.02], [0.035, -0.6, 0.62], 0.017, mat('#17130f', { roughness: 0.6 })));
      body.add(a, l);
      legs.push({ a, l, s });
    }
  } else if (pose === 'kneel') {
    // 무릎을 축으로 상체와 허벅지가 앞으로 쓰러진다. 두 손은 등 뒤에 묶여 있다.
    fallen = group([body], 0, 0.07, 0.14);
    body.position.set(0, 0.42, -0.14);
    for (const s of [-1, 1]) {
      body.add(arm([s * 0.19, 0.46, 0], [s * 0.25, 0.22, -0.1], [s * 0.035, 0.1, -0.2]));
      fallen.add(limb([s * 0.09, 0.42, -0.14], [s * 0.1, 0, 0], 0.075, pants));
      root.add(limb([s * 0.1, 0.07, 0.14], [s * 0.1, 0.06, -0.3], 0.054, pants), box(0.08, 0.07, 0.2, '#1a1a1c', s * 0.1, 0.05, -0.42));
    }
    body.add(box(0.13, 0.03, 0.05, '#c9c4b4', 0, 0.12, -0.17));
    root.add(fallen);
  } else {
    for (const s of [-1, 1]) {
      root.add(
        limb([s * 0.085, 0.045, 0], [s * 0.11, 0.045, 0.42], 0.074, pants),
        limb([s * 0.11, 0.04, 0.42], [s * 0.12, -0.36, 0.4], 0.052, pants),
        box(0.085, 0.07, 0.24, '#1a1a1c', s * 0.12, -0.42, 0.46),
      );
    }
  }

  let blink = 2 + Math.random() * 3;
  const now = { doubt: 0, fear: 0, open: 0, aim: 0 };
  root.headTop = (target) => head.getWorldPosition(target).add(new T.Vector3(0, 0.2, 0));
  /** doubt: 의심 0~1, fear: 두려움 0~1, talking: 말하는 중 */
  root.animate = (t, dt, { doubt = 0, fear = 0, talking = false, walk = 0, gaze = 0, aim = 0, kick = 0, fall = 0 } = {}) => {
    const k = Math.min(1, dt * 3);
    now.doubt += (doubt - now.doubt) * k;
    now.fear += (fear - now.fear) * k;
    now.open += ((talking ? 0.35 + 0.65 * Math.abs(Math.sin(t * 11) * Math.sin(t * 5.3)) : 0) - now.open) * Math.min(1, dt * 18);
    now.aim += (aim - now.aim) * Math.min(1, dt * 5);
    const shake = now.fear * 0.004 * Math.sin(t * 31);
    body.rotation.x = 0.015 * Math.sin(t * 1.4) + now.fear * 0.07 - now.doubt * 0.05;
    body.position.x = shake;
    neck.rotation.set(0.03 * Math.sin(t * 0.9) + now.fear * 0.1 - now.doubt * 0.05 + (talking ? 0.025 * Math.sin(t * 4.1) : 0), gaze + 0.06 * Math.sin(t * 0.55), now.doubt * 0.14 + 0.015 * Math.sin(t * 0.7));
    blink -= dt;
    if (blink < 0) blink = 1.6 + Math.random() * 3.6;
    const closed = blink < 0.13 ? 1 : 0;
    face.lids.forEach((lid) => { lid.rotation.x = closed ? 0.6 : -0.42 + face.lid * 0.55 + now.doubt * 0.16 - now.fear * 0.24; });
    face.eyes.forEach((eye) => { eye.rotation.set(-now.doubt * 0.05, 0.12 * Math.sin(t * 0.8) * (1 - now.doubt), 0); });
    face.brows.forEach((brow, i) => {
      const s = i ? 1 : -1;
      brow.rotation.z = s * (now.doubt * 0.36 - now.fear * 0.34);
      brow.position.y = 0.035 - now.doubt * 0.005 + now.fear * 0.005;
    });
    face.inside.scale.y = 0.06 + now.open * 0.55;
    face.lower.position.y = -0.0595 - now.open * 0.0075;
    legs.forEach(({ a, l, s }) => {
      const swing = walk * s * Math.sin(t * 5.2);
      l.rotation.x = swing * 0.42;
      a.rotation.x = -swing * 0.32 - (s === 1 ? now.aim * 1.42 + kick * 0.25 : 0);
    });
    if (fallen) fallen.rotation.set(fall * 1.5, 0, fall * 0.12);
  };
  return root;
}
