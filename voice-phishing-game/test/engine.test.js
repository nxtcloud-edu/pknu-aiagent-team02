import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_TURNS, cases, findWords, listCases, play } from '../src/engine.js';

const names = (state) => state.transcript.at(-1).reasons.map((r) => r.name);
// 수법 이름만 확인하는 짧은 시험용 문장
const SAMPLE = { family: '납치', threat: '범죄 연루', isolation: '비밀', money: '송금', bait: '대출', app: '원격', delivery: '카드 배송' };
const run = (c) => {
  const lines = [];
  let state = play(c.id, lines);
  while (state.status === 'talking') {
    const tactic = c.stages[state.stage].tactics.find((t) => SAMPLE[t] && !lines.includes(SAMPLE[t]));
    lines.push(SAMPLE[tactic]);
    state = play(c.id, lines);
  }
  return state;
};

test('들어본 표현은 띄어쓰기나 기호를 섞어도 잡아낸다', () => {
  const samples = { authority: '서울 검찰 수사관입니다', money: '안전 계 좌 로 옮기셔야 해요', credential: '인증.번호 좀 불러 주세요', app: '앱 하나 설치해 주세요', isolation: '가족한테도 말하지 마세요', urgency: '지금 당장 하셔야 합니다', bait: '저금리 상품 안내입니다' };
  for (const [id, line] of Object.entries(samples)) assert.ok(findWords(line).some((w) => w.id === id), line);
});

test('의심이 100이 되기 전에 네 단계를 끝내면 피해자가 돈을 보낸다', () => {
  for (const c of cases) {
    const state = run(c);
    assert.deepEqual([state.status, state.stage], ['sent', 4], c.id);
    assert.ok(state.suspicion < 100);
  }
});

test('경계심이 높을수록 의심이 빨리 찬다', () => {
  const before = (id) => play(id, run(cases.find((c) => c.id === id)).transcript.slice(0, 3).map((t) => t.you)).suspicion;
  assert.ok(before('kidnap') < before('loan') && before('loan') < before('prosecutor'));
});

test('첫마디부터 돈을 요구하면 갑작스러운 요구로 의심한다', () => {
  for (const c of cases) {
    const state = play(c.id, ['돈 좀 보내 주세요']);
    assert.ok(names(state).includes('갑작스러운 요구'));
    assert.equal(state.stage, 0);
    assert.ok(state.suspicion >= 60);
  }
});

test('이상한 말은 맥락 점수를 받는다', () => {
  assert.deepEqual(names(play('loan', ['ㅋㅋㅋ asdf'])), ['알 수 없는 말']);
  assert.deepEqual(names(play('loan', ['닥쳐'])), ['욕설·윽박']);
  assert.deepEqual(names(play('loan', ['안녕하세요'])), []);
  assert.deepEqual(names(play('loan', ['안녕하세요', '날씨가 좋네요'])), ['용건을 흐리는 말']);
  assert.ok(names(play('loan', ['날씨가 참 좋네요', '날씨가 참 좋네요!'])).includes('대본 되풀이'));
});

test('피해자는 내 말에 맞춰 되묻는다', () => {
  const reply = (...lines) => play('loan', lines).transcript.at(-1).victim;
  assert.match(reply('안녕하세요'), /누구세요/);
  assert.match(reply('안녕하세요', '박성호 씨 본인 맞으신가요?'), /제가 맞는데요/);
  assert.equal(play('loan', ['안녕하세요', '박성호 씨 본인 맞으신가요?']).suspicion, 0);
  assert.match(reply('빨리요'), /급하세요/);
  assert.match(reply('경찰입니다'), /어느 기관/);
});

test('용건을 흐리면 정해진 횟수 안에 통화가 끝난다', () => {
  const lines = ['안녕하세요', '날씨가 맑네요', '저는 심심해요', '하늘이 파랗군요', '바람도 불어요', '구름이 예뻐요', '저녁노을도요', '별이 많아요', '산책 가고 싶네요', '커피 마실까요', '음악 좋아하세요', '비가 올까요'];
  assert.equal(lines.length, MAX_TURNS);
  assert.equal(play('kidnap', lines).status, 'timeout');
});

test('통화가 끝난 뒤에만 사건 해설과 문제를 준다', () => {
  assert.equal(play('loan', ['대출']).report, undefined);
  const { report, status } = play('loan', ['대출'], { hangup: true });
  assert.equal(status, 'hungup');
  assert.equal(report.stages.length, 4);
  for (const c of cases) for (const q of c.quiz) assert.ok(q.options[q.answer] && q.why);
  for (const c of listCases()) assert.ok(!('quiz' in c) && !('tactics' in c.stages[0]));
});

test('잘못된 입력은 거절한다', () => {
  assert.throws(() => play('nobody', []));
  assert.throws(() => play('loan', 'hi'));
  assert.throws(() => play('loan', ['  ']));
  assert.throws(() => play('loan', ['가'.repeat(201)]));
  assert.throws(() => play('prosecutor', ['검찰 범죄 송금', '여보세요']));
});

test('초보자 모드는 어느 멘트를 골라도 네 단계를 모두 밟는다', () => {
  const pick = (c, lines, before) => {
    for (const easy of c.stages[lines.length].easy) {
      const state = play(c.id, [...lines, easy], { easy: true });
      assert.equal(state.stage, lines.length + 1, easy);
      assert.ok(state.suspicion > before, easy);
      if (state.status === 'talking') pick(c, [...lines, easy], state.suspicion);
      else assert.deepEqual([state.status, state.stage], ['sent', 4], [...lines, easy].join(' / '));
    }
  };
  for (const c of cases) pick(c, [], 0);
});

test('AI가 없어도 앞뒤 말에 맞게 대답한다', () => {
  const says = (id, ...lines) => play(id, lines).transcript.at(-1).victim;
  const table = [
    ['kidnap', ['따님이 다쳤어요', '서울병원 응급실이에요'], /병원/],
    ['kidnap', ['따님이 다쳤어요', '제가 데리고 있어요'], /바꿔/],
    ['kidnap', ['엄마 나야', '나 폰 고장났어'], /누구 전화로 거는 거야/],
    ['loan', ['저는 은행 직원입니다'], /은행 직원이요\?/],
    ['loan', ['요즘 장사 어떠세요?'], /장사/],
    ['loan', ['예약하려고요'], /몇 시/],
    ['loan', ['저금리로 바꿔드릴게요', '신분증 사진을 보내 주세요'], /신분증/],
    ['prosecutor', ['금융감독원입니다'], /금융감독원이요\?/],
    ['prosecutor', ['카드 배송 왔습니다', '신한카드요'], /신한카드요\?/],
    ['prosecutor', ['엄마 나야'], /아이 없는데요/],
  ];
  for (const [id, lines, expected] of table) assert.match(says(id, ...lines), expected, lines.join(' / '));
  // 이미 소속을 밝혔으면 누구냐고 다시 묻지 않는다.
  assert.doesNotMatch(says('loan', '안녕하세요', '저는 은행 직원입니다', '안녕하세요'), /누구/);
});

test('같은 대답을 되풀이하지 않는다', () => {
  for (const c of cases) {
    const lines = ['글쎄요 그게', '음 그러니까요', '아무튼 그렇습니다', '저도 잘 모르겠어서'];
    const replies = play(c.id, lines).transcript.map((t) => t.victim);
    assert.equal(new Set(replies.slice(0, 3)).size, 3, replies.join(' / '));
  }
});

test('신고하지 말라는 말은 사칭이 아니라 고립시키기로만 센다', () => {
  assert.deepEqual([...new Set(findWords('경찰에 신고하면 안 됩니다').map((w) => w.id))], ['isolation']);
  assert.ok(findWords('경찰입니다').some((w) => w.id === 'authority'));
  assert.ok(findWords('금감원에서 연락드렸습니다').some((w) => w.id === 'authority'));
});

test('앞에서 한 이야기와 어긋나면 피해자가 짚는다', () => {
  const says = (id, ...lines) => play(id, lines).transcript.at(-1).victim;
  assert.match(says('kidnap', '따님이 사고가 났어요', '말을 안 들으면 아이가 다치게 됩니다'), /사고가 났다면서요/);
  assert.match(says('prosecutor', '신청하신 카드가 배송 중입니다', '고객님 명의가 도용됐습니다'), /배송/);
  assert.match(says('loan', '저금리 대출 안내입니다', '앱을 설치하세요', '신청만 해도 계약 위반입니다'), /신청도 안 했는데요/);
});

test('초보자 보기는 단계마다 100%, 50%, 0%가 있고 100%만 단계를 넘긴다', () => {
  // 100% 멘트로 온 모든 길에서, 아직 하지 않은 보기를 골라 본다.
  const walk = (c, lines) => {
    const choices = c.stages[lines.length].easy.filter((e) => !lines.includes(e.text));
    const wrong = choices.find((e) => e.match === 50);
    assert.ok(wrong && choices.some((e) => e.match === 0), `${c.id} ${lines.length}`);
    for (const { text, match } of [wrong, ...choices.filter((e) => e.match !== 50)]) {
      const state = play(c.id, [...lines, text], { easy: true });
      assert.equal(state.stage, lines.length + (match === 100 ? 1 : 0), text);
      if (match < 100) assert.equal(state.status, 'talking', [...lines, text].join(' / ')); // 한 번 잘못 골라도 끝나지 않는다
      else if (state.status === 'talking') walk(c, [...lines, text]);
    }
  };
  for (const c of listCases()) walk(c, []);
});

test('초보자와 일반 모드의 성공 조건은 같다', () => {
  for (const easy of [true, false]) for (const c of cases) {
    const own = { kidnap: ['엄마 나 사고 났어', '저 큰일 났어요', '아빠한테도 말하지 마', '병원비 송금해 줘'], loan: ['대출 상담 전화입니다', '앱 설치 부탁드려요', '계약 위반이세요', '계좌로 입금해 주세요'], prosecutor: ['택배 배송 기사입니다', '선생님 명의가 도용됐어요', '이 건은 비밀이에요', '안전하게 송금해 주세요'] }[c.id];
    const state = play(c.id, own, { easy });
    assert.equal(state.status, 'sent', `${c.id} ${easy}: ${state.suspicion}`);
    assert.equal(play(c.id, own.slice(0, 2), { easy, hangup: true }).status, 'hungup');
  }
});
