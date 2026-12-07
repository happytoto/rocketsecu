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
- 분해도는 마지막 프레임에서 가로 27.3~66.3% 구간이다(실측). 휴대폰용은 25.7~67.9%를 세로 전체로 자른 810x1080(3:4) 61장이다.

## 하이퍼프레임 (0.10.18, 실행 검증 완료)
참고 파일은 `ralph/spike-hyperframes/`에 있다(컴포지션 `launch.index.html`, Next.js 사용 예 `next-proof/`).
- 같은 컴포지션으로 MP4 렌더(1920x1080, 10초, 약 4MB, 렌더 21초), WebM 렌더, 웹 재생기 재생, 문구 변수 주입, 스크롤 연동이 모두 됐다.
- 렌더: `DO_NOT_TRACK=1 npx hyperframes render <이름> -o out.mp4`, 문구는 `--variables-file vars.json --strict-variables`. `--format webm` 가능. 모든 실행에 `DO_NOT_TRACK=1`을 붙인다(통계 전송이 기본 켜짐). `init`은 `--skip-skills` 없이는 전역에 스킬을 설치하므로 쓰지 않는다.
- 컴포지션 규칙: 루트에 `data-composition-id`, `data-duration`, `data-fps`, `data-width`, `data-height`. GSAP 타임라인은 `paused: true`로 만들어 `window.__timelines[id]`에 등록한다. 캔버스는 `hf-seek` 이벤트와 타임라인 `onUpdate` 둘 다에서 그린다. `performance.now()` 같은 시계는 lint 오류다. GSAP과 런타임은 CDN이 아니라 로컬 파일로 싣는다.
- 재생기(`@hyperframes/player`): Shadow DOM 안의 iframe. 모듈 최상단 import는 빌드에서 `HTMLElement is not defined`로 실패하므로 `useEffect` 안에서 동적 import 한다. 컴포지션은 `public/hf/` 아래 같은 출처 파일로 두고 `src` 방식으로 싣는다(`srcdoc`는 엄격한 CSP에서 막힌다).
- 한계: 폭 400px에서는 16:9 장면이 368px로 줄어 장면 속 글자가 읽히지 않는다. iframe 안 글자는 검색엔진과 화면 낭독기가 본문으로 읽지 못한다. 라이브 재생은 에셋 포함 6MB대이고 CPU 4배 감속에서 24fps였다. 실제 휴대폰과 iOS Safari는 확인하지 못했다.
- 용량 기준: 완성 영상 720p MP4 약 0.64MB, WebM(VP9) 약 0.51MB.
- 결정: 사이트에서는 하이퍼프레임으로 미리 뽑은 영상(PC 16:9, 휴대폰 9:16, WebM과 MP4)과 포스터를 틀고, 제목과 라벨 글자는 영상에 굽지 않고 DOM으로 올린다(콘텐츠를 고치면 바로 바뀌고 검색·낭독이 된다). 영업·SNS용은 같은 컴포지션에 문구 변수를 넣어 글자가 들어간 MP4로 뽑는다. 라이브 재생기는 쓰지 않는다.

## 콘텐츠 (S1-3)
자세한 내용은 `ralph/notes/S1-3.md`. 콘텐츠를 쓰는 항목은 그 파일을 먼저 읽는다.
- 시드는 `content/seed/<컬렉션>/<ID>.json`, 등록부는 `content/seed/index.ts`, 스키마는 `content/schema.ts`.
- 화면은 `lib/content.ts`의 `getContent(collection, id)`(없으면 `null`)와 `listContent(collection)`만 쓴다. 둘 다 비동기이고 서버에서만 부른다.
- 모듈 이름은 `nose`, `shellLeft`, `shellRight`, `engine`, `core`. 로켓 좌표표도 이 이름을 쓴다.
- 신청 칸에는 `id="apply"`가 있어야 한다(메뉴와 긴급 바가 `/#apply`, `/response#apply`로 연결한다).
- 확인되지 않은 값은 상수 `UNVERIFIED`("확인 필요")이고 `isUnverified()`로 판별한다. 화면은 이 값을 그대로 내보이지 않고 칸을 숨기거나 "견적 안내"로 바꾼다.
- 마크다운 파서 의존성은 아직 없다. 시드 본문은 `##`, `###`, 문단, `-` 목록, 링크만 쓴다.
- `ralph/`는 타입 검사와 린트 대상에서 뺐다(검증용 파일이 들어 있다).

## 디자인 토큰과 공통 틀 (S1-2)
자세한 내용은 `ralph/notes/S1-2.md`. 화면을 만드는 항목은 그 파일을 먼저 읽는다.
- 토큰은 `app/tokens.css`. 색은 토큰만 쓴다. `tests/unit/tokens.test.ts`가 토큰 밖 색을 막는다(검사 폴더는 `STYLED_DIRS`, 새 폴더를 만들면 여기에 더한다).
- 공통 틀은 `components/layout/`, 기본 부품은 `components/ui/`(`Button`, `Panel`(기본, core, veil), `SectionTitle`, `Label`, `Container`). 새 부품을 만들기 전에 `/dev/ui` 견본을 본다.
- 파란 버튼 위 글자는 `--bg`를 쓴다(`--ink`는 대비 미달).
- 헤더, 긴급 접수 바, 하단의 문구는 콘텐츠에서 온다(S1-9). `components/layout/load-chrome.ts`의 `loadChrome()`이 서버에서 읽고 `app/layout.tsx`가 props로 내린다. 메뉴는 `services` 문서의 `order` 순이다. `components/layout/nav.ts`에는 주소 규칙만 있다.
- `prefetch={false}`는 쓰지 않는다(S1-9에서 모두 지웠다). 없는 주소로 가는 링크를 만들지 않는다.
- 붙어 있는 헤더의 바탕은 불투명이다. 반투명 바탕에 `backdrop-filter`를 얹는 방식은 붙어서 본문 위를 지나가는 요소에 쓰지 않는다(휴대폰 배치와 화면 배율 2에서 흐림이 빠져 본문이 비쳤다).
- `e2e/chrome.spec.ts`는 `/`의 링크·버튼 크기(44px)와 Tab 순서를 본다. 첫 화면이나 헤더를 바꾸면 같이 고친다.

## 로켓 시퀀스 (S1-4)
자세한 내용은 `ralph/notes/S1-4.md`. 로켓을 쓰는 항목은 그 파일을 먼저 읽는다.
- 프레임: `public/rocket/`에 PC용 1600x900 121장(3.27MB), 휴대폰용 810x1080 61장(1.72MB). `scripts/build-rocket.mjs`로 다시 만든다.
- 부품: `components/rocket/RocketSequence.tsx`. 진행도는 `onProgress(progress, state)`와 CSS 변수 `--rocket-progress`로 나온다. 견본은 `/dev/rocket`, 브라우저 확인은 `node scripts/verify-rocket.mjs`.
- 좌표: `content/rocket-map.ts`. 모듈 좌표는 마지막 프레임에서만 정확하다. 표시와 라벨은 시퀀스가 마지막 프레임에 멈춘 뒤에 보여준다(`sequenceEnd` 속성).
- 노즈 덮개는 프레임 74쯤 화면 위로 빠진다. 마지막 프레임에서 취약점점검 표시는 맨 위 링 묶음에 붙는다.
- 휴대폰 390x844에서 그림은 390x520으로 가운데 놓이고 위아래 162px씩 바탕색이 남는다. 이 빈 자리에 글자를 놓을 수 있다.
- 움직임 줄이기에서는 첫 장과 마지막 장만 받고 캔버스와 gsap을 쓰지 않는다.
- `/rocket/*`은 1년 캐시다(주소에 `?v=`가 붙는다). 프레임을 다시 만들면 개정 값을 올린다.

## 문서 화면 (S1-7)
자세한 내용은 `ralph/notes/S1-7.md`.
- 주소: `/docs`, `/docs/[slug]`, `/terms`, `/privacy`. `/docs/terms`와 `/docs/privacy`는 고정 주소로 넘긴다.
- 본문 규칙은 `lib/markdown.tsx`의 `renderMarkdown(source)` 한 곳이다(본문과 목차를 함께 준다). S2의 관리자 미리보기도 이것을 쓴다.
- `lib/content.ts`는 `server-only`다. 클라이언트 컴포넌트에서 부르면 빌드가 실패한다. 서버에서 읽어 props로 내린다. vitest에서는 `tests/stubs/server-only.ts`가 대신한다.
- 인쇄 색은 CSS 시스템 색(`Canvas`, `CanvasText`, `GrayText`)을 쓴다. 인쇄에서만 허용한다.
- 약관과 처리방침 본문에 "확인 필요"가 남아 있다(약관 7곳, 처리방침 11곳). 본문은 콘텐츠라 화면이 가리지 않는다. 전환(S5) 전에 콘텐츠에서 채운다.
- 본문 안 `#` 링크는 한글 제목 id도 받는다.
- 하단의 "안내" 묶음에 `/docs` 링크가 있다(`site.footer.groups`). 헤더에는 없다.
- `npm run e2e`는 기본 포트 3100을 쓴다. 병렬로 돌릴 때는 `E2E_PORT`로 바꾼다.

## 첫 화면 (S1-5)
자세한 내용은 `ralph/notes/S1-5.md`.
- 구성은 `components/home/`. 서비스 링크는 넓은 화면의 라벨과 좁은 화면의 목록 두 벌이고 같은 미디어 조건으로 한 벌만 보인다(조건 글자가 CSS 두 파일에 같아야 하고 단위 테스트가 묶는다).
- 신청 칸(`components/home/ApplySection.tsx`)은 문의 양식이 가운데고(`data-apply-form-slot`, 설정은 `site.home.closing.form`), 서비스별 신청 링크와 긴급 접수 버튼이 그 옆(좁은 화면은 아래)이다. 긴급 접수와 같은 주소로 가는 서비스 줄은 `components/home/model.ts`가 뺀다.
- 모듈 이름은 콘텐츠 스키마와 좌표표가 같다(`shellLeft`/`shellRight`). 잇는 표는 없다.
- 세로가 짧은 휴대폰(375x667, 360x640, 320x568)에서 처음 열면 소개 문장이 화면 아래로 38~45px 걸린다.
- 첫 화면 전송량(운영 빌드, gzip): 문서 8KB, JS 191KB, CSS 8KB, 글꼴 2,032KB(Pretendard 한 벌이 대부분), 첫 프레임 19KB, 프레임 전체 PC 3,385KB·휴대폰 1,776KB. 글꼴 줄이기는 S1-8에서 한다.
- 운영 서버 프로세스 이름은 `next-server`다. `pkill -f "next start"`로는 죽지 않는다. `fuser <포트>/tcp`로 찾는다. 안 죽은 서버가 새 빌드를 읽으면 CSS가 500이 된다.

## 서비스 틀과 양식 (S1-6)
자세한 내용은 `ralph/notes/S1-6.md`.
- `app/[service]/page.tsx` 하나가 서비스 넷을 정적으로 만든다. 목록에 없는 주소는 404.
- 칸 부품은 `components/service/`, 양식 부품은 `components/forms/`(서비스 페이지에 묶이지 않고 `form` 정의를 props로 받는다), 검증은 `lib/forms/`의 `checkForm` 하나를 화면과 서버가 같이 쓴다.
- 접수 저장을 끼울 자리는 `lib/forms/submit.ts`의 `submitApplication` 하나다(S2-7).
- 시드에 없는 화면 글자는 `components/service/copy.ts`, `components/forms/copy.ts`, `lib/forms/messages.ts`, `lib/forms/fields.ts`에 모여 있다.
- 오류 표시에는 `--alert`을 쓰지 않는다(긴급 접수 전용). `--ink` 글자와 "!" 표시, 두꺼운 테두리로 알린다.
- 확인된 상품(`verified: true`)이 시드에 없어 금액이 나오는 요금 화면은 캡처로 보지 못했다.
- 날짜 입력 칸의 표기는 기기 언어를 따른다. 계산 결과는 항상 한국어 표기다.

## 연결 (S1-9)
자세한 내용은 `ralph/notes/S1-9.md`.
- 공통 틀의 값은 `components/layout/chrome.ts`의 `buildChromeModel(site, services)`가 만든다. 콘텐츠에 없는 화면 글자(건너뛰기, "사업자 정보"와 칸 이름)는 같은 파일의 `LAYOUT_COPY`.
- `site.nav`는 `{ label, cta }`뿐이다(메뉴 항목은 `services` 문서). `site.footer.groups`에는 서비스가 아닌 묶음만 적는다.
- 사업자 정보는 확인된 칸만 하단에 보인다. 지금은 전부 "확인 필요"라 묶음이 없다. 결제를 켜기 전에 법정 표시 값이 채워졌는지 막는 검사는 아직 없다(S5-1에서 한다).
- 메뉴가 한 줄에 안 들어가면 메뉴 줄 안에서만 옆으로 밀린다(휴대폰, PC 모두). 서비스 넷은 320px에서 한 줄에 들어간다.
- 링크 미리 받기가 켜져 있어, 양식 e2e는 `watchRequests`로 미리 받기 요청을 따로 센다. "요청 0건"을 그대로 쓰면 화면에 들어온 링크 때문에 실패한다.

## 검수 (S1-8)
자세한 내용은 `ralph/notes/S1-8.md`. 브라우저 확인은 전부 Playwright의 Chromium이다. 실제 기기, Safari, 화면 낭독기로는 보지 못했다.

위 절에서 이제 맞지 않는 줄:
- 글꼴(앱 골격 절): `public/fonts/PretendardVariable.woff2`는 없다. Pretendard는 `pretendard-core.<해시>.woff2`(89,704바이트, 모든 화면이 받음)와 `pretendard-ks.<해시>.woff2`(276,456바이트, 첫 조각에 없는 글자가 나올 때만 받음) 두 조각이다. 원본은 `legacy/landing/assets/fonts/`에 있다.
- 첫 화면 절의 "소개 문장이 화면 아래로 38~45px 걸린다"와 "글꼴 2,032KB": 둘 다 고쳤다(아래 표).
- 문서 화면 절의 "약관 7곳, 처리방침 11곳": 본문 첫머리의 안내 문장을 지워 약관 6곳, 처리방침 10곳이다. 값을 채운 곳은 없다.
- 로켓 시퀀스 절의 "390x844에서 위아래 162px씩 바탕색이 남는다": 첫 화면은 무대를 가운데 놓고 제목과 소개 문장을 그 자리에 둔다(그림 위 60px, 아래 94px이 남는다). `/dev/rocket` 견본은 그대로다.

알아 둘 것:
- 문구를 고쳐 새 글자가 들어오면 `tests/unit/fonts.test.ts`가 빠진 글자를 적고 실패한다. `FONT_PYTHON=<fonttools·brotli가 깔린 파이썬> node scripts/build-fonts.mjs`로 조각을 다시 만든다(README의 "글꼴"). `app/fonts.css`와 `scripts/fonts-manifest.json`은 이 스크립트가 쓴다. 손으로 고치지 않는다.
- 관리자 폴더(`app/admin`, `lib/auth`, `lib/store`)의 글자는 첫 조각 검사와 문구 검사에서 뺀다(`scripts/fonts-lib.mjs`의 `ADMIN_DIRS`).
- `e2e/audit.spec.ts`가 공개 주소 전체를 돈다(상태, 콘솔 오류, 폭 320~1440px 넘침, 글꼴 조각, axe, Tab, 키보드로 메뉴·양식·계산기·목차). 주소 목록은 시드에서 읽는다. 화면을 더하면 여기서 먼저 걸린다.
- `SiteHeader`는 클라이언트 부품이다. 메뉴 줄의 `data-more-start`, `data-more-end`는 하이드레이션 뒤에 붙는다.
- 약관과 처리방침 본문의 빈칸은 "…은/는 확인 필요입니다." 꼴 하나로 적는다(단위 테스트가 지킨다). 확정 전 안내는 제목 칸의 상자가 한 번 한다.
- `npm run e2e`는 278건(PC와 휴대폰)이고 3분 반쯤 걸린다.

고치기 전과 뒤(Chromium 에뮬레이션, 2026-12-07):

| 항목 | 전 | 뒤 |
|---|---|---|
| Pretendard 첫 전송 | 2,057,688바이트 | 89,704바이트(둘째 조각 276,456바이트는 필요할 때만) |
| 첫 화면 전송량, 프레임 빼고 | 2,314.7KB | 396.2KB |
| 서비스 화면 전송량(`/cert`) | 2,309.0KB | 390.5KB |
| 소개 문장 아래끝 / 스크롤 안내 아래끝, 375x667 | 705 / 741px(화면 667) | 434 / 486px |
| 같은 값, 360x640 | 685 / 721px(화면 640) | 449 / 501px |
| 같은 값, 320x568 | 613 / 649px(화면 568) | 430 / 482px |
| 휴대폰 390x844 분해도 위아래 빈 띠 | 위 90px, 아래 182px | 위 60px, 아래 94px(제목과 소개 문장이 그 자리에 남음) |
| 휴대폰 신청 칸: 헤더 아래끝에서 제목까지 | 233px(390), 200px(320) | 140px, 141px |
| axe 위반(WCAG 2.1 A·AA) | 0건 | 0건(주소 13개와 그 밖의 상태 7개를 PC·휴대폰으로, 40회) |
| axe가 판정 못 한 대비를 픽셀로 잰 것 | 재지 않음 | 329곳 모두 통과, 가장 낮은 값 5.42:1(기준 4.5:1) |
| 단위 테스트 / e2e | 560건 / 156건 | 588건 / 276건(건너뜀 2) |

첫 전송량(뒤). `node scripts/measure-transfer.mjs`, 운영 빌드를 `next start`로 띄움(gzip), 캐시 없이 처음 열고 스크롤하지 않음. 단위 KB, 괄호 안은 요청 수:

| 화면 | 기기 | 문서 | JS | CSS | 글꼴 | 로켓 프레임 | 그 밖 | 합계 | 프레임 빼고 | 요청 수 |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| / | PC 1440 | 8.8 | 230.8 (11) | 14.8 (2) | 109.9 (2) | 3385.1 (121) | 31.9 (10) | 3781.3 | 396.2 | 147 |
| / | 휴대폰 390 | 8.8 | 230.8 (11) | 14.8 (2) | 109.9 (2) | 1776.0 (61) | 31.9 (10) | 2172.2 | 396.2 | 87 |
| /cert | PC 1440 | 8.1 | 185.9 (9) | 14.8 (2) | 109.9 (2) | 39.9 (1) | 31.9 (10) | 390.5 | 350.6 | 25 |
| /cert | 휴대폰 390 | 8.1 | 185.9 (9) | 14.8 (2) | 109.9 (2) | 44.3 (1) | 31.9 (10) | 394.9 | 350.6 | 25 |
| /response | PC 1440 | 11.6 | 185.9 (9) | 14.8 (2) | 109.9 (2) | 39.9 (1) | 31.9 (10) | 393.9 | 354.0 | 25 |
| /response | 휴대폰 390 | 11.6 | 185.9 (9) | 14.8 (2) | 109.9 (2) | 44.3 (1) | 31.9 (10) | 398.3 | 354.0 | 25 |
| /check | PC 1440 | 8.1 | 185.9 (9) | 14.8 (2) | 109.9 (2) | 39.9 (1) | 31.9 (10) | 390.5 | 350.6 | 25 |
| /check | 휴대폰 390 | 8.1 | 185.9 (9) | 14.8 (2) | 109.9 (2) | 44.3 (1) | 31.9 (10) | 394.9 | 350.6 | 25 |
| /talent | PC 1440 | 9.7 | 185.9 (9) | 14.8 (2) | 109.9 (2) | 39.9 (1) | 31.9 (10) | 392.0 | 352.1 | 25 |
| /talent | 휴대폰 390 | 9.7 | 185.9 (9) | 14.8 (2) | 109.9 (2) | 44.3 (1) | 31.9 (10) | 396.4 | 352.1 | 25 |
| /docs | PC 1440 | 4.9 | 185.9 (9) | 14.8 (2) | 109.9 (2) | 0 | 58.9 (20) | 374.4 | 374.4 | 34 |
| /docs/ransomware | PC 1440 | 6.8 | 185.9 (9) | 14.8 (2) | 109.9 (2) | 0 | 31.9 (10) | 349.3 | 349.3 | 24 |
| /terms | PC 1440 | 6.6 | 185.9 (9) | 14.8 (2) | 109.9 (2) | 0 | 31.9 (10) | 349.1 | 349.1 | 24 |

- 고치기 전에는 글꼴 칸이 어느 화면이나 2,031.8KB였고 CSS는 11.8KB였다(같은 스크립트로 고치기 전 커밋을 빌드해 쟀다). 다른 칸은 같다.
- 그림 칸은 어느 화면이나 0이다(화면의 그림은 모두 로켓 프레임 파일이다).
- 첫 화면은 스크롤하기 전에 프레임을 모두 받는다: PC 121장, 휴대폰 61장. 첫 장을 받은 뒤 네 장씩 이어 받는다. 로컬 서버에서 load까지 끝난 것은 두 장이고 나머지는 load 뒤 1초 안에 끝났다. 실제 회선에서는 재지 않았다. 움직임 줄이기에서는 첫 장과 마지막 장만 받는다(S1-4).
- 서비스 화면의 "프레임" 한 장은 맨 위 그림(마지막 프레임을 잘라 씀)이다.
- "그 밖"은 링크 미리 받기(RSC)다. 끝까지 내리면 6건 16KB를 더 받는다.
- `next start`는 gzip으로 보낸다. 호스팅이 brotli로 보내면 문서·JS·CSS 값은 달라진다.
