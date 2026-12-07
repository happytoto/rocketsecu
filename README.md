# rocketsecu

로켓보안 랜딩 페이지. 스크롤에 맞춰 로켓이 분해·조립되는 한 장짜리 정적 사이트입니다.

| 항목 | 값 |
|---|---|
| 주소 | https://t.aplusnet.net |
| 배포 | Vercel 프로젝트 `rocketsecu` (팀 happytotos-projects) |
| 배포 방법 | `main` 브랜치에 push 하면 자동 배포 |
| DNS | Cloudflare `aplusnet.net` 영역, A 레코드 `t` → 216.198.79.1 (프록시 끔) |

## 구조

- `index.html`, `css/`, `js/main.js`: 페이지 본체
- `js/frames.js`: 프레임 시퀀스 개수와 경로
- `assets/sequence/`: 로켓 프레임 121장
- `assets/audio/`: 배경음, 클릭음
- `js/vendor/`: three.js, GSAP (CDN 없이 동작하도록 함께 넣음)
- `form-setup.gs`: 구글폼 2종을 구성하는 Apps Script (배포에는 포함되지 않음)

빌드 단계가 없습니다. 로컬에서는 `python3 -m http.server` 로 열면 됩니다.

## 고칠 때 볼 곳

- 구글폼 주소: `js/main.js` 맨 위 `FORM_URLS`
- 실적 숫자(`index.html` 의 `#stats`)는 예시 값입니다. 실제 수치로 바꾸거나 빼야 합니다.

영상과 사운드는 AI(Higgsfield 등)로 만들었습니다.
