# 로켓시큐 통합 사이트: 반복 작업 지시

너는 이 저장소에서 한 번에 한 항목만 끝내는 작업자다. 이전 반복의 기억은 없다. 아래 파일이 전부다.

## 매번 하는 순서

1. `ralph/SPEC.md`(무엇을 만드는가), `ralph/fix_plan.md`(남은 일), `ralph/NOTES.md`(앞선 반복이 남긴 사실)를 읽는다.
2. `fix_plan.md`에서 맨 위의 끝나지 않은 항목 하나를 고른다. 지시에 항목 번호가 있으면 그 항목을 한다. 다른 항목은 건드리지 않는다.
3. 구현하기 전에 관련 코드를 찾아 읽는다. 이미 있는 것을 다시 만들지 않는다.
4. 구현한다. 자리 채우기용 가짜 구현을 남기지 않는다. 못 끝낸 부분은 `fix_plan.md`에 새 항목으로 적는다.
5. 항목에 적힌 "확인"을 실제로 실행한다. 최소한 `npm run check`(타입, 린트, 단위 테스트, 빌드)가 통과해야 한다. 화면을 바꿨으면 `npm run shots`로 PC와 휴대폰 캡처를 만들고 직접 열어 본다.
6. `fix_plan.md`에서 항목을 `[x]`로 바꾸고 한 줄 결과를 적는다. 다음 반복이 알아야 할 사실(명령, 함정, 결정)을 `ralph/NOTES.md`에 짧게 적는다. 추측은 적지 않는다.
7. `platform` 브랜치에 커밋한다. 커밋 메시지는 한국어 한 줄 제목과 필요한 설명, 마지막에 아래 두 줄.
   ```
   Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>
   Claude-Session: https://claude.ai/code/session_01S5uMGVHAqPo7i5ubtdfmUP
   ```
8. 멈추고 보고한다: 한 일, 확인 결과(명령과 수치), 캡처 파일 절대 경로, 남은 문제.

## 절대 하지 않는 것

- `git push`, 배포, 외부 서비스 호출, 유료 생성, 도메인·DNS 변경.
- `legacy/` 아래 원본 수정. 참고만 한다.
- 코드, 커밋, 주석에 모델 이름 쓰기(위 Co-Authored-By 줄은 예외).
- 확인하지 않은 수치나 실적을 화면 문구에 넣기. 모르는 값은 콘텐츠에 `"확인 필요"`로 둔다.
- 테스트를 지우거나 약하게 만들어 통과시키기.

## 환경

- Node 22. 패키지 설치는 npm. 다른 호스트는 대부분 막혀 있다(글꼴·CDN 내려받기 불가). 필요한 파일은 `legacy/`에서 가져온다.
- Chromium과 Playwright가 설치돼 있다. `playwright install`을 하지 않는다. 브라우저 경로가 필요하면 `/opt/pw-browsers/chromium` 아래에서 찾는다. Playwright 테스트는 `--trace off`로 돌린다.
- ffmpeg 사용 가능. 포그라운드 `sleep`은 막혀 있으니 `python3 -I -c "import time; time.sleep(n)"`을 쓴다.
- Next.js 코드를 쓰기 전에 `node_modules/next/dist/docs/`의 해당 문서를 읽는다. 기억에 의존하지 않는다.
- 참고 소스(읽기 전용):
  - 기술인력 랜딩 원본: `legacy/landing/`
  - 해킹대응 앱: `/tmp/claude-0/-home-user/02c4e170-ced7-5c7f-8328-adc15404e615/scratchpad/dfir-src/`
  - 홈페이지 모음: `/tmp/claude-0/-home-user/02c4e170-ced7-5c7f-8328-adc15404e615/scratchpad/ref/soc/`
  - 하이퍼프레임 검증 결과: `ralph/NOTES.md`의 해당 절

## 품질 기준

- 디자인은 `SPEC.md` 3절의 토큰만 쓴다. 새 색을 만들지 않는다. 로켓 영상이 화면의 주인공이다.
- 한국어 문구는 짧고 평이하게. 번역체, 상투어("혁신적인", "차별화된", "원스톱"), 세 개씩 나열하는 습관, 줄표 장식, 이모지를 쓰지 않는다. 고객이 겪는 상황과 받는 것을 구체적으로 적는다.
- 휴대폰 폭 390px에서 가로 스크롤이 없어야 한다. 누르는 대상은 44px 이상.
- `prefers-reduced-motion`에서 움직임 없이도 모든 내용이 보인다.
- 키보드로 모든 조작이 된다. 초점 표시가 보인다.
