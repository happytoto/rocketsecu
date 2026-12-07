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
| `npm run e2e` | 화면 테스트 (Playwright, `e2e/*.spec.ts`). 운영 빌드를 새로 만들어 3100번 포트에 띄우고 PC와 휴대폰 크기로 검사 |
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
- `public/fonts/`: Pretendard, Space Grotesk 글꼴 파일. `app/fonts.css`의 `@font-face`가 읽습니다.
- `scripts/`: `shots.mjs`(캡처), `shots-lib.mjs`(캡처 설정과 표 출력)
- `tests/unit/`: 단위 테스트
- `e2e/`: 화면 테스트
- `ralph/`: 제작 명세, 남은 일, 반복 작업 지시, 반복 사이에 전하는 사실
- `legacy/landing/`: 기존 정적 랜딩 원본. 참고만 하고 고치지 않습니다. 로켓 프레임 121장(`assets/sequence/`), 글꼴, 구글폼 Apps Script가 들어 있습니다.

스타일은 CSS 변수와 CSS Modules로 씁니다. Tailwind는 쓰지 않습니다.

## 설정에서 알아 둘 것

- Next.js 사용 통계 전송을 껐습니다(`package.json` 스크립트의 `NEXT_TELEMETRY_DISABLED=1`).
- `next.config.ts`에서 개발 서버의 `AGENTS.md` 자동 생성, 업그레이드 알림, 개발 배지를 껐습니다.
- `/fonts/*` 응답은 30일 캐시합니다(`next.config.ts`의 `headers`).

기존 랜딩의 영상과 사운드는 AI(Higgsfield 등)로 만들었습니다.
