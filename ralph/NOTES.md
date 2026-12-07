# 반복 사이에 전하는 사실

확인한 것만 적는다. 날짜는 2026-12-07 기준.

## 저장소
- 작업 브랜치는 `platform`. `main`은 운영 중인 정적 랜딩(t.aplusnet.net)이라 건드리지 않는다. push는 반복 작업자가 하지 않고 총괄이 한다.

## 앱 골격 (S1-1)
- 버전: Next.js 16.5.0(Turbopack 기본), React 19.3.1, TypeScript 6.0.3, ESLint 9.39.5, vitest 5.1.2, @playwright/test 1.63.0.
- TypeScript는 6.0.x에 묶었다. `eslint-config-next` 16.5.0과 `typescript-eslint`가 `<6.1.0`만 받는다. ESLint도 9에 묶었다. `eslint-plugin-react`, `import`, `jsx-a11y`가 10을 peer로 받지 않는다.
- @playwright/test는 1.63.0에 묶었다. 설치된 Chromium이 리비전 1243이고 1.63.0이 그 리비전을 쓴다. 버전을 올리면 브라우저를 못 찾는다. `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers`가 셸에 잡혀 있어 경로 지정 없이 `chromium.launch()`가 된다.
- TypeScript 6은 `types` 기본값이 비어 있다. `tsconfig.json`에 `"types": ["node"]`를 넣어 두었다.
- 단위 테스트는 `*.test.ts(x)`(지금은 `tests/unit/`), Playwright는 `e2e/*.spec.ts`. vitest 환경은 node이고 jsdom은 설치하지 않았다. 화면 부품은 `react-dom/server`의 `renderToStaticMarkup`으로 검사한다(`tests/unit/home.test.tsx`). CSS Modules와 `@/` 별칭은 vitest에서 그대로 된다.
- `npm run e2e`는 매번 운영 빌드를 새로 만들어 3100번 포트에 띄운다(`E2E_PORT`로 변경). 프로젝트는 `pc`(1440x900)와 `mobile`(390x844) 둘.
- `npm run shots`는 기본으로 운영 빌드를 새로 만들어 빈 포트에 띄운 뒤 찍는다. 찍을 주소는 `scripts/shots-lib.mjs`의 `DEFAULT_ROUTES`에 더하거나 인자로 준다(`npm run shots -- /cert`). 운영 빌드에서 404인 화면은 `npm run shots -- --dev /dev/ui`로 개발 서버에서 찍는다. 상태가 200이 아니거나 가로 넘침, 콘솔 오류가 있으면 종료 코드 1.
- 개발 서버는 `localhost`가 아닌 주소(예: `127.0.0.1`)로 열면 HMR 웹소켓을 막아 콘솔 오류가 난다. 개발 서버 주소는 `localhost`로 쓴다.
- `next dev`는 기본 설정에서 저장소 루트에 `AGENTS.md`를 만들고, 업그레이드 알림으로 `next dev`와 `next build`를 멈출 수 있다. `next.config.ts`에서 `agentRules: false`, `experimental.agentUpgrade: false`로 껐다. 개발 배지도 `devIndicators: false`로 껐다.
- Next.js 사용 통계 전송은 `package.json` 스크립트의 `NEXT_TELEMETRY_DISABLED=1`로 껐다. `.env`에 적는 방식은 확인하지 못했다. `next`를 직접 실행할 때는 이 변수를 붙인다.
- `/home/user/package-lock.json`이 상위 폴더에 있어서 `next.config.ts`에 `turbopack.root`를 저장소로 고정했다.
- `shots/`, `next-env.d.ts`, `*.tsbuildinfo`, `test-results/`는 git에 넣지 않는다.
- 글꼴: `public/fonts/PretendardVariable.woff2`(2,057,688바이트), `SpaceGroteskVariable.woff2`(22,288바이트). `app/fonts.css`에서 `font-display: swap`으로 싣고 미리 받기(preload)는 하지 않는다. `/fonts/*`는 30일 캐시.
- `app/globals.css`에 바탕용 변수 여섯 개(`--bg`, `--ink`, `--ink-dim`, `--blue`, `--font-sans`, `--font-label`)가 있다. S1-2에서 `app/tokens.css`를 만들 때 이쪽으로 옮기고 `globals.css`에서는 지운다.
- 루트에 `.vercelignore`가 없다. 지금은 `legacy/`(약 16MB)도 배포 업로드에 들어간다.

## 로켓 영상
- 프레임: `legacy/landing/assets/sequence/frame_0001.jpg` ~ `frame_0121.jpg`, 1920x1080, 합계 약 8.3MB.
- 내용: 프레임 1 부근은 조립된 크롬 로켓, 뒤로 갈수록 위쪽 노즈·링, 좌우 외피, 가운데 빛나는 코어, 아래 엔진·핀으로 분해된다. 배경은 검정에 왼쪽 파랑, 오른쪽 자홍 빛기둥.
- 분해도는 프레임 가로의 약 32~63% 구간에 걸쳐 있다(대략값, S1-4에서 다시 잰다).
