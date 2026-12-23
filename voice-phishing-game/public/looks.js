// 등장인물의 생김새. 모두 만들어 낸 얼굴이며 실존 인물이 아니다.
// wide·tall 얼굴 비율, jaw 턱이 좁아지는 정도, chin 턱 너비, cheek 광대, nose [너비, 높이], eye [너비, 뜬 정도, 사이], lip [너비, 두께]
export const AGENTS = [
  // 1번: 마른 얼굴, 덥수룩한 앞머리, 후드티
  { skin: '#d8ab8c', hair: '#191514', hairStyle: 'fringe', top: '#59636f', wear: 'hoodie', wide: 0.95, tall: 1.03, jaw: 0.34, cheek: 1.5, nose: [0.9, 1], eye: [1, 0.05, 0], lip: [0.95, 0.9], age: 27, tired: 0.8, stubble: 0.35, moles: [[0.42, -0.3]] },
  // 2번: 둥근 얼굴, 단발에 주근깨, 티셔츠
  { skin: '#dfb497', hair: '#3a251b', hairStyle: 'bangs', top: '#8a5a4a', wear: 'print', wide: 1.05, tall: 0.96, jaw: 0.36, cheek: 0.4, nose: [0.85, 0.75], eye: [1.12, -0.1, 0.02], lip: [0.85, 1.25], age: 24, tired: 0.4, freckles: true, build: 0.92 },
  // 3번: 각진 턱, 짧은 머리, 안경
  { skin: '#c4936f', hair: '#131011', hairStyle: 'buzz', top: '#56624a', wear: 'collar', wide: 1.06, tall: 1, jaw: 0.18, chin: 1.6, cheek: 0.8, nose: [1.25, 1.1], eye: [0.9, 0.15, 0.01], brow: 1.5, lip: [1.1, 1], age: 34, tired: 0.5, stubble: 0.6, glasses: true, build: 1.12 },
  // 4번: 긴 얼굴, 묶은 머리
  { skin: '#e0b89d', hair: '#201716', hairStyle: 'bun', top: '#6a4f68', wear: 'cardigan', shirt: '#cfc6bd', wide: 0.93, tall: 1.06, jaw: 0.44, cheek: 1, nose: [0.8, 1.15], eye: [1.05, 0, 0], brow: 0.75, lip: [1, 1.15], age: 30, tired: 0.6, moles: [[-0.3, -0.42]], build: 0.9 },
];

// 관리책: 살집 있는 얼굴, 벗어진 머리, 콧수염, 뺨의 흉터, 금목걸이
export const BOSS = { skin: '#bd8763', hair: '#26211f', hairStyle: 'receding', top: '#25262c', wear: 'jacket', shirt: '#7a2d2a', chain: true, gun: true, pants: '#1a1b1f', wide: 1.15, tall: 0.98, jaw: 0.12, chin: 1.5, cheek: 0.3, nose: [1.5, 1.15], eye: [0.85, 0.3, 0.01], brow: 1.6, lip: [1.2, 0.8], age: 53, tired: 0.9, stubble: 0.4, mustache: true, scar: [[0.62, 0], [0.42, -0.4]], build: 1.34 };
// 경비: 캄보디아인. 갸름하고 광대가 높은 얼굴, 짧은 곱슬머리, 조끼
export const GUARD = { skin: '#94623f', hair: '#100d0c', hairStyle: 'curly', top: '#5c5d42', wear: 'vest', pants: '#2a2c24', gun: true, wide: 0.98, tall: 1.02, jaw: 0.26, chin: 1.1, cheek: 1.7, nose: [1.35, 0.85], eye: [1.08, 0.1, 0.01], brow: 1.1, lip: [1.15, 1.45], age: 33, tired: 0.3, stubble: 0.15 };

export const VICTIMS = {
  // 윤미경 46: 부드러운 얼굴, 파마머리, 가디건
  kidnap: { skin: '#dcb194', hair: '#3b261d', hairStyle: 'perm', top: '#8c4d50', wear: 'cardigan', shirt: '#ddd3c6', wide: 1.03, tall: 0.98, jaw: 0.34, cheek: 0.6, nose: [0.95, 0.85], eye: [1.05, 0, 0], brow: 0.8, lip: [0.95, 1.05], lipColor: '#b05a55', age: 46, tired: 0.6, build: 1.02 },
  // 박성호 58: 햇볕에 탄 넓은 얼굴, 흰머리, 앞치마
  loan: { skin: '#b67f5c', hair: '#77706b', hairStyle: 'receding', top: '#5d6b72', wear: 'apron', shirt: '#7a2f28', wide: 1.12, tall: 1, jaw: 0.16, chin: 1.35, cheek: 0.9, nose: [1.4, 1.05], eye: [0.88, 0.28, 0.01], brow: 1.35, lip: [1.1, 0.75], age: 58, tired: 1, stubble: 0.55, spots: true, build: 1.22 },
  // 이서연 31: 갸름한 얼굴, 긴 머리, 안경, 셔츠
  prosecutor: { skin: '#e5bea3', hair: '#17120f', hairStyle: 'long', top: '#4a5878', wear: 'collar', shirt: '#dfe2e6', wide: 0.94, tall: 1.03, jaw: 0.46, cheek: 0.8, nose: [0.75, 1.1], eye: [1.1, 0.05, 0], brow: 0.9, lip: [0.9, 1.1], lipColor: '#b8605a', age: 31, tired: 0.2, glasses: true, moles: [[0.3, 0.02]], build: 0.92 },
};

export const CLERKS = [
  { skin: '#c99a7a', hair: '#1b1716', hairStyle: 'part', top: '#4b4a3c', wear: 'collar', wide: 1.1, tall: 0.96, jaw: 0.18, nose: [1.2, 0.9], eye: [0.85, 0.3, 0], age: 41, tired: 1, stubble: 0.7, build: 1.2 },
  { skin: '#d6a687', hair: '#4a3022', hairStyle: 'fringe', top: '#2f3b46', wear: 'hoodie', wide: 0.95, tall: 1.05, jaw: 0.42, nose: [0.9, 1.2], eye: [1, 0.1, 0], age: 23, tired: 0.8, build: 0.95 },
];
const uniform = { top: '#1b2436', wear: 'police', pants: '#151a26' };
export const OFFICERS = [
  { ...uniform, skin: '#94623f', hair: '#141010', hairStyle: 'buzz', wide: 1.06, jaw: 0.16, chin: 1.3, cheek: 1.4, nose: [1.4, 0.9], eye: [1, 0.05, 0], lip: [1.15, 1.35], age: 41, mustache: true, build: 1.15 },
  { ...uniform, skin: '#d8aa8c', hair: '#171313', hairStyle: 'part', wide: 1, tall: 1.04, jaw: 0.24, chin: 1.2, nose: [1, 1.2], eye: [0.95, 0.1, 0], brow: 1.3, age: 38, stubble: 0.25, build: 1.08 },
  { ...uniform, skin: '#875636', hair: '#0f0c0b', hairStyle: 'curly', wide: 0.95, jaw: 0.34, cheek: 1.5, nose: [1.3, 0.8], eye: [1.1, 0, 0], lip: [1.1, 1.4], age: 28 },
  { ...uniform, skin: '#e0b698', hair: '#1f1715', hairStyle: 'bun', wide: 0.96, tall: 1.02, jaw: 0.4, nose: [0.8, 1], eye: [1.05, 0, 0], brow: 0.85, lip: [0.95, 1.1], age: 33, build: 0.95 },
];
export const MOTHER = { skin: '#d3a587', hair: '#8d8580', hairStyle: 'perm', top: '#7b4a52', wear: 'cardigan', shirt: '#d9cdb9', pants: '#3b3a44', wide: 1.03, tall: 0.95, jaw: 0.3, cheek: 0.9, nose: [1.05, 0.8], eye: [0.95, 0.25, 0], brow: 0.65, lip: [0.95, 0.7], age: 61, tired: 0.9, spots: true, build: 1.06 };
