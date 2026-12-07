# rocketsecu

로켓시큐 통합 사이트. 보안인증컨설팅, 해킹대응, 취약점점검, 기술인력을 사이트 하나로 합치는 Next.js 앱입니다. 무엇을 만드는지는 `ralph/SPEC.md`, 남은 일은 `ralph/fix_plan.md`에 있습니다.

| 항목 | 값 |
|---|---|
| 작업 브랜치 | `platform` (새 앱) |
| 운영 중인 사이트 | https://t.aplusnet.net (`main` 브랜치의 정적 랜딩) |
| 배포 | Vercel 프로젝트 `rocketsecu` (팀 happytotos-projects) |
| DNS | Cloudflare `aplusnet.net` 영역 |

`main`은 운영 중인 랜딩이라 전환 전까지 고치지 않습니다.

## 실행

Node 22.12 이상, npm.

```bash
npm install
npm run dev      # http://localhost:3000
```

| 명령 | 하는 일 |
|---|---|
| `npm run dev` | 개발 서버 |
| `npm run build` | 운영 빌드 |
| `npm run start` | 운영 빌드 실행 |
| `npm run typecheck` | 경로 타입 생성 뒤 `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run test` | 단위 테스트 (vitest, `*.test.ts`와 `*.test.tsx`) |
| `npm run e2e` | 화면 테스트 (Playwright, `e2e/*.spec.ts`). 운영 빌드를 새로 만들어 3100번 포트에 띄우고 PC와 휴대폰 크기로 검사. `e2e/audit.spec.ts`가 공개 주소 전체의 상태, 콘솔 오류, 가로 넘침, 접근성(axe, WCAG 2.1 A·AA), 키보드 조작을 봅니다 |
| `npm run shots` | 주요 주소를 1440px와 390px로 캡처해 `shots/`에 저장하고 상태, 가로 넘침, 콘솔 오류를 표로 출력 |
| `npm run check` | typecheck, lint, test, build를 차례로 실행 |

`shots` 사용법:

```bash
npm run shots                      # 운영 빌드를 새로 만들어 기본 주소를 찍는다
npm run shots -- /cert /talent     # 찍을 주소를 고른다
npm run shots -- --dev /dev/ui     # 개발 서버로 찍는다
SHOTS_BASE_URL=http://localhost:3000 npm run shots   # 이미 떠 있는 서버를 쓴다
```

기본으로 찍는 주소는 `scripts/shots-lib.mjs`의 `DEFAULT_ROUTES`입니다. 상태가 200이 아니거나, 가로로 넘치거나, 콘솔 오류가 있으면 종료 코드 1로 끝납니다.

## 구조

- `app/`: 화면 (App Router). `layout.tsx`가 `fonts.css`와 `globals.css`를 싣습니다.
- `public/fonts/`: Pretendard 조각 둘과 Space Grotesk 글꼴 파일, 라이선스 고지. `app/fonts.css`의 `@font-face`가 읽습니다(아래 "글꼴").
- `scripts/`: `shots.mjs`(캡처), `shots-lib.mjs`(캡처 설정과 표 출력), `build-fonts.mjs`(글꼴 조각 만들기), `measure-transfer.mjs`(전송량 측정), `verify-rocket.mjs`(로켓 프레임 검사)
- `tests/unit/`: 단위 테스트
- `e2e/`: 화면 테스트
- `ralph/`: 제작 명세, 남은 일, 반복 작업 지시, 반복 사이에 전하는 사실
- `legacy/landing/`: 기존 정적 랜딩 원본. 참고만 하고 고치지 않습니다. 로켓 프레임 121장(`assets/sequence/`), 글꼴, 구글폼 Apps Script가 들어 있습니다.

스타일은 CSS 변수와 CSS Modules로 씁니다. Tailwind는 쓰지 않습니다.

## 글꼴

Pretendard 원본(2,057,688바이트)을 그대로 싣지 않고 두 조각으로 나눠 싣습니다.

- 첫 조각 `pretendard-core.<해시>.woff2`: 방문자 화면의 문구(시드와 코드)에 실제로 나오는 글자와 기본 라틴·숫자·기호. 모든 화면이 이 조각만 받습니다.
- 둘째 조각 `pretendard-ks.<해시>.woff2`: 한글 완성형(KS X 1001) 2,350자 가운데 첫 조각에 없는 글자. `unicode-range`로 묶여 있어서, 첫 조각에 없는 글자가 화면에 나올 때만 브라우저가 받습니다.
- 두 조각 어디에도 없는 글자(완성형 밖의 드문 음절, 한자)는 `--font-sans`의 시스템 글꼴로 그려집니다.

문구를 고쳐 새 글자가 들어오면 단위 테스트(`tests/unit/fonts.test.ts`)가 빠진 글자를 알려 줍니다. 그때 조각을 다시 만듭니다.

```bash
python3 -m venv .venv-fonts && .venv-fonts/bin/pip install fonttools brotli   # 처음 한 번
FONT_PYTHON=.venv-fonts/bin/python node scripts/build-fonts.mjs
```

`build-fonts.mjs`는 `legacy/landing/assets/fonts/PretendardVariable.woff2`를 읽어 조각 파일, `app/fonts.css`, `scripts/fonts-manifest.json`을 다시 씁니다. 같은 문구에서는 같은 파일(같은 해시)이 나옵니다. 굵기 축은 화면이 쓰는 400~900만 남깁니다. 관리자 화면(`app/admin`, `lib/auth`, `lib/store`)의 글자는 첫 조각에 넣지 않습니다.

Pretendard와 Space Grotesk는 SIL Open Font License 1.1입니다. 라이선스 전문은 `public/fonts/OFL-Pretendard.txt`, `public/fonts/OFL-SpaceGrotesk.txt`에, 고친 내용은 `public/fonts/NOTICE.txt`에 있습니다. Pretendard는 이름이 예약되어 있어(Reserved Font Name) 조각 파일 안의 글꼴 이름은 `Rocketsecu Sans`로 바꿨습니다. CSS에서 부르는 이름(`"Pretendard Variable"`)은 그대로입니다.

## 전송량 재기

```bash
node scripts/measure-transfer.mjs            # 운영 빌드를 새로 만들어 띄운 뒤 잰다
node scripts/measure-transfer.mjs / /cert    # 잴 주소를 고른다
MEASURE_BASE_URL=http://localhost:3000 node scripts/measure-transfer.mjs   # 이미 떠 있는 서버를 쓴다
```

화면마다 캐시가 빈 브라우저로 처음 열었을 때 받은 바이트와 요청 수를 종류별(문서, JS, CSS, 글꼴, 그림, 로켓 프레임)로 표로 출력합니다. 재는 법은 파일 위 주석에 있습니다.

## 설정에서 알아 둘 것

- Next.js 사용 통계 전송을 껐습니다(`package.json` 스크립트의 `NEXT_TELEMETRY_DISABLED=1`).
- `next.config.ts`에서 개발 서버의 `AGENTS.md` 자동 생성, 업그레이드 알림, 개발 배지를 껐습니다.
- `/fonts/*` 응답은 30일 캐시합니다(`next.config.ts`의 `headers`).

기존 랜딩의 영상과 사운드는 AI(Higgsfield 등)로 만들었습니다.
