# 그 말, 어디서 들었는데

보이스피싱 콜센터를 3D로 재현한 예방 게임입니다. 의심이 100이 되기 전에 실제 사건의 네 단계를 끝내면 피해자가 돈을 보내고, 성공한 수에 따라 결말이 달라집니다. 통화가 끝날 때마다 어디서 끊었어야 했는지 보여 줍니다. 총격과 피, 구타가 나오는 성인용입니다.

## 실행

Node.js 22.9 이상이 필요합니다.

- **더블클릭:** `start.bat`을 실행하면 필요한 패키지를 설치하고 브라우저를 엽니다. 끄려면 검은 창을 닫습니다. 게임 파일을 고치면 저절로 다시 읽으므로 브라우저만 새로고침하면 됩니다.
- **명령:** 처음 한 번 `npm install`, 그다음 `npm start` 후 http://localhost:8080 접속

시작 화면의 난이도에서 **초보자**를 고르면 통화 창에 단계마다 보기 3개와 실제 사건과의 일치도(%)가 나옵니다. 가장 높은 말만 고르면 피해자가 속아 돈을 보내고, 성공 조건과 결말은 일반 모드와 같습니다. 골라서 그대로 보내거나 고쳐 쓰거나 직접 쓸 수 있습니다.

## AI 피해자 켜기

설정이 없으면 정해진 대답이 나와 대화가 딱딱합니다. AI를 켜면 피해자가 통화 전체를 읽고 대답합니다. 셋 중 하나를 고르고 게임을 다시 실행합니다. 어느 쪽이든 키나 권한은 서버에만 있고, 플레이어의 브라우저로는 가지 않습니다.

**Kiro CLI, ACP로 연결 (내 PC에서 추천, 키 없음)**

1. [Kiro CLI](https://kiro.dev/docs/getting-started/installation/)를 설치하고 `kiro-cli login`으로 로그인합니다.
2. `.env` 파일에 한 줄을 넣습니다.

```
AI_PROVIDER=kiro
```

Kiro 크레딧을 씁니다. Kiro에는 도구를 주지 않아 파일이나 명령은 쓸 수 없고, Kiro가 남기는 통화 기록은 대답을 받을 때마다 지웁니다. 내 Kiro 계정으로 답하므로 여러 사람이 쓰는 공개 주소에는 쓰지 않습니다.

**AWS Bedrock (배포할 때 추천, API 키 없음)**

1. AWS 콘솔의 Bedrock에서 Claude 모델을 쓸 수 있는지 확인합니다. 요금은 그 AWS 계정으로 나옵니다.
2. 게임을 올린 서버의 IAM 역할에 `bedrock:InvokeModel` 권한을 줍니다. 내 PC에서는 AWS CLI로 로그인한 권한을 씁니다.
3. 환경변수를 넣습니다. 내 PC에서는 `.env`에 적습니다.

```
AI_PROVIDER=bedrock
AWS_REGION=us-east-1
```

**Claude API 키**

[Claude Console](https://platform.claude.com/)에서 만든 키를 서버 환경변수나 비밀 저장소에 `ANTHROPIC_API_KEY`로 넣습니다. 내 PC에서는 `.env`에 적습니다. 쓴 만큼 키 주인에게 요금이 나옵니다.

| 환경변수 | 뜻 |
|---|---|
| `AI_DAILY_LIMIT` | 하루에 AI를 부르는 최대 횟수. 기본 300회, 한 판에 많으면 36회 |
| `AI_MODEL` | 다른 모델을 쓸 때의 모델 ID |

`.env`는 공유하지 마세요. AI를 켜면 입력한 멘트가 외부 AI로 전송됩니다.

## S3에 올리기 (서버 없이)

```powershell
npm run build:s3
```

`s3-site` 폴더가 생깁니다. 그 안의 파일을 모두 S3 버킷 맨 위에 올리면 `index.html`이 소개 페이지, `play/index.html`이 게임입니다. 판정은 브라우저에서 하고 AI 피해자는 빠집니다. 게임이나 `intro`를 고치면 다시 만들어 올립니다.

## 개발

```powershell
npm run dev
```

```powershell
npm test
```

| 위치 | 내용 |
|---|---|
| `data/cases.json` | 사건, 피해자, 복습 문제 |
| `data/tactics.json` | 의심 단어와 점수 |
| `src/engine.js` | 의심과 단계 판정 |
| `src/victim.js` | AI 피해자 |
| `src/acp.js` | ACP로 Kiro CLI 부르기 |
| `public/looks.js` | 인물의 생김새 |
| `src/server.js` | 웹 서버와 API |
| `public/` | 3D 게임 화면 |
| `docs/SPEC.md` | 규칙, 구조, 배포, 개발 단계 명세서 |
