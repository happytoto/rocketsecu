# 남은 일

위에서부터 하나씩 한다. 끝나면 `[x]`로 바꾸고 결과를 한 줄 적는다.

## S1 바탕과 화면

- [x] **S1-1 앱 골격.** 결과: Next.js 16.5.0 앱을 루트에 만들고 기존 랜딩을 `legacy/landing/`으로 옮김. `npm run check` 통과(단위 17건), `npm run e2e` 4건 통과, `npm run shots`가 `shots/home-pc.png`, `shots/home-mobile.png` 생성(200, 가로 넘침 없음, 콘솔 오류 없음). `/`는 제목과 한 줄 소개만 있는 임시 화면이고 S1-5에서 바꾼다. 기존 정적 랜딩 파일(`index.html`, `css/`, `js/`, `assets/`, `form-setup.gs`, `package*.json`, `vercel.json`, `.vercelignore`)을 `legacy/landing/`으로 옮긴다(git mv). 저장소 루트에 Next.js(App Router, TypeScript, 최신 안정판) 앱을 만든다. Tailwind는 쓰지 않고 CSS 변수와 CSS Modules를 쓴다. 글꼴 파일은 `legacy/landing/assets/fonts`에서 `public/fonts`로 복사해 `@font-face`로 싣는다. 스크립트: `dev`, `build`, `lint`, `typecheck`, `test`(vitest), `e2e`(Playwright), `shots`(주요 주소를 1440px와 390px로 캡처해 `shots/`에 저장, 가로 넘침과 콘솔 오류를 표로 출력), `check`(typecheck+lint+test+build). `vercel.json`은 Next.js용으로 새로 쓴다. README를 새 구조에 맞게 고친다. 확인: `npm run check` 통과, `npm run shots`가 `/` 캡처를 만든다.
- [ ] **S1-2 디자인 토큰과 공통 틀.** `SPEC.md` 3절 토큰을 `app/tokens.css`에 정의. 공통 레이아웃: 헤더(로고 글자, 서비스 4개, 신청), 해킹대응 긴급 바, 하단(사업자 정보 자리). 기본 부품: 버튼, 패널, 칸 제목, 라벨, 본문 폭. 부품 견본 페이지 `/dev/ui`(운영 빌드에서는 404). 확인: check 통과, `/dev/ui` PC·휴대폰 캡처를 직접 보고 토큰 외 색이 없는지 확인.
- [ ] **S1-3 콘텐츠 스키마와 시드.** `content/schema.ts`(zod): site, service, product, doc. `content/seed/*.json`에 site 1개, service 4개(cert, response, check, talent), product, docs(약관, 개인정보처리방침, 가이드 몇 개). 문구는 기존 사이트에서 가져와 다듬는다: 보안인증컨설팅은 `ref/soc/consulting.html`, 취약점점검은 `ref/soc/index.html`·`methodology`·`faq`, 해킹대응은 `dfir-src/src/lib/cms/fields.json`과 `ref/soc/response`, 기술인력은 `legacy/landing/index.html`. 실적 수치와 요금 중 확인되지 않은 값은 `"확인 필요"`. `lib/content.ts`의 `getContent(collection, id)`와 `listContent(collection)`만 화면이 쓴다. 확인: 시드 전부가 스키마를 통과하는 단위 테스트, check 통과.
- [ ] **S1-4 로켓 시퀀스.** `legacy/landing/assets/sequence`의 121프레임으로 PC용(가로 1600px WebP)과 휴대폰용(가운데 영역 세로 자르기 720x1280 WebP) 두 벌을 `public/rocket/`에 만든다(ffmpeg, 스크립트 `scripts/build-rocket.mjs`로 재현 가능하게). `components/rocket/RocketSequence.tsx`: 캔버스에 그리고 GSAP ScrollTrigger로 스크롤 진행도에 맞춘다. 첫 프레임을 포스터로 먼저 보여주고 나머지는 뒤에서 받는다(스크롤을 막지 않음). `prefers-reduced-motion`이면 정지 포스터 두 장(조립, 분해)만 보여준다. 분해 프레임에서 모듈 다섯 곳(노즈, 좌 외피, 우 외피, 엔진, 코어)의 좌표를 `content/rocket-map.ts`에 비율로 기록한다(프레임을 직접 열어 확인). 확인: 견본 페이지 `/dev/rocket`에서 PC·휴대폰 캡처(스크롤 0%, 50%, 100%), 분해도가 휴대폰에서 잘리지 않음.
- [ ] **S1-5 첫 화면.** `/`: 조립된 로켓과 한 줄 제목 → 스크롤하면 분해되며 모듈 넷에 서비스 이름과 한 줄 설명이 붙고 각 서비스 페이지로 연결 → 코어에서 공통 기능(결제, 인증, 암호화, 콘텐츠 관리가 고객에게 주는 것) → 신청. 움직임 없이도 같은 내용이 순서대로 읽힌다. 확인: check, PC·휴대폰 캡처 4장면, 키보드로 서비스 넷에 도달.
- [ ] **S1-6 서비스 틀과 네 페이지.** `app/[service]/page.tsx` 하나가 시드로 네 페이지를 만든다. 다섯 칸 + 선택 칸(SPEC 4절). 모션 자리는 해당 모듈을 확대한 정지 화면(S4에서 장면으로 교체할 자리 표시를 코드에만 남김). 신청 칸은 양식 종류 넷. S1에서는 제출을 저장하지 않고, 검증 후 "미리보기에서는 접수되지 않습니다"를 보여준다. 확인: 네 주소 캡처, 양식 검증 단위 테스트, e2e로 네 주소 200과 콘솔 오류 0.
- [ ] **S1-7 문서 틀.** `/docs/[slug]`, `/terms`, `/privacy`. 마크다운 본문, 목차, 버전 표시. 확인: 캡처, e2e.
- [ ] **S1-8 검수.** 전 주소 e2e(상태, 콘솔 오류, 가로 넘침, 초점 이동), 접근성 자동 점검, 문구 다듬기(품질 기준의 금지 표현 검색), 첫 화면 전송량 측정과 기록. 확인: 결과 표를 `ralph/NOTES.md`에 기록.

## S2 콘텐츠 관리 (S1 뒤에 항목을 나눈다)

## S3 결제 (S2 뒤에 항목을 나눈다)

## S4 모션

- [ ] **S4-1 장면 틀.** `motion/` 아래에 하이퍼프레임 컴포지션 공통 틀(로켓 프레임 배경, 부품 확대, HUD 선과 도형, 문구 변수)을 만든다. `scripts/render-motion.mjs`로 서비스 하나를 PC 16:9와 휴대폰 9:16, WebM과 MP4, 포스터로 뽑는다. 사이트용은 글자 없이, 영업용은 문구 변수를 넣어 뽑는다. 확인: lint 0, ffprobe 값, 프레임 캡처.
- [ ] **S4-2 장면 네 개.** cert, response, check, talent. 각 장면은 해당 부품에서 시작한다. 확인: 네 장면 캡처를 직접 보고 서로 구별되는지, 움직임이 한 화면에 하나인지.
- [ ] **S4-3 화면 연결.** 서비스 틀의 모션 칸이 영상을 지연 로드로 틀고 DOM 글자를 올린다. 움직임 줄이기에서는 포스터만. 확인: 네 주소 PC·휴대폰 캡처, 전송량.

## S5 전환
