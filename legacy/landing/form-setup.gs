/**
 * 로켓보안 구글폼 마무리 스크립트 (2026-12-07 시험 결과 반영)
 *
 * 실행할 함수: finishAll  (한 번만)
 *
 * 하는 일
 *  1. 폼① 전문가 등록: 지금 "제목 없는 질문" 하나뿐이라 9문항으로 다시 구성
 *  2. 폼② 서비스 신청: 문항은 그대로 두고 동의 문항만 교체
 *     ("동의하지 않음"을 골라도 접수되던 것을 막음)
 *  3. 시험 제출분([테스트]로 시작하는 응답)만 골라 삭제
 *  4. 두 폼 응답을 스프레드시트 한 개로 모음
 *  5. 두 폼 게시 확인
 *
 * 다른 파일의 상수에 기대지 않도록 폼 ID를 이 안에 직접 적었습니다.
 */
function finishAll() {
  var EXPERT_ID = '1SAbWKlw5l8xEKB6czgye8hYrh0C8lxgxWA48wsvpx-U';
  var SERVICE_ID = '1d45ANq9qbYbILreuYTRyi25H-2z6U3m0pHoBeSzYe8o';
  var CONSENT_TITLE = '개인정보 수집·이용 동의';
  var CONSENT_CHOICE = '위 내용을 확인했고 동의합니다';

  /* ── 1. 폼① 전문가 등록 ── */
  var e = FormApp.openById(EXPERT_ID);
  e.getItems().forEach(function (i) { e.deleteItem(i); });
  e.setTitle('로켓보안 전문가 등록')
   .setDescription('로켓보안 심사·진단 전문가 풀 등록 신청서입니다. 3분이면 끝납니다.\n제출 시각이 자동 기록되므로 신청일과 서명은 따로 받지 않습니다.')
   .setConfirmationMessage('등록이 접수됐습니다. 검토 후 매칭 가능한 프로젝트가 생기면 연락드립니다.');
  e.addTextItem().setTitle('성명').setRequired(true);
  e.addTextItem().setTitle('휴대전화번호').setRequired(true);
  e.addTextItem().setTitle('이메일').setRequired(true);
  e.addMultipleChoiceItem().setTitle('자격 등급').setRequired(true)
   .setChoiceValues(['심사원보', '심사원', '선임심사원', '해당 없음 (경력으로 지원)']);
  e.addTextItem().setTitle('심사원 자격번호').setHelpText('자격 보유자만 입력하세요.');
  e.addCheckboxItem().setTitle('전문분야 (복수 선택)').setRequired(true)
   .setChoiceValues(['클라우드', 'AI', '개인정보', '인프라 (서버·네트워크)', '개발보안', '보안시스템', '모의해킹·취약점 진단', '기타']);
  e.addMultipleChoiceItem().setTitle('최근 1년 심사·진단 참여').setRequired(true)
   .setChoiceValues(['없음', '1~2회', '3~5회', '6회 이상']);
  e.addTextItem().setTitle('참여 가능 지역·시기').setHelpText('예: 수도권, 1월 중순부터 / 원격 위주 희망');
  e.addCheckboxItem().setTitle(CONSENT_TITLE).setRequired(true)
   .setHelpText('목적: 전문가 풀 등록·프로젝트 매칭·연락\n항목: 위에 기재한 정보\n보유 기간: 등록 말소 요청 시까지\n동의하지 않으면 등록할 수 없습니다.')
   .setChoiceValues([CONSENT_CHOICE]);
  removeUntitled_(e);
  Logger.log('폼① 전문가 등록: ' + e.getItems().length + '문항 (9 정상)');

  /* ── 2. 폼② 서비스 신청: 동의 문항만 교체 ── */
  var f = FormApp.openById(SERVICE_ID);
  f.getItems().forEach(function (i) { if (i.getTitle() === CONSENT_TITLE) f.deleteItem(i); });
  f.addCheckboxItem().setTitle(CONSENT_TITLE).setRequired(true)
   .setHelpText('목적: 상담·견적 연락\n항목: 위에 기재한 정보\n보유 기간: 상담 종료 후 1년\n동의하지 않으면 접수할 수 없습니다.')
   .setChoiceValues([CONSENT_CHOICE]);
  removeUntitled_(f);
  Logger.log('폼② 서비스 신청: ' + f.getItems().length + '문항 (7 정상)');

  /* ── 3. 시험 제출분 삭제 ── */
  var removed = 0;
  f.getResponses().forEach(function (r) {
    var first = r.getItemResponses()[0];
    if (first && String(first.getResponse()).indexOf('[테스트') === 0) { f.deleteResponse(r.getId()); removed++; }
  });
  Logger.log('시험 응답 삭제: ' + removed + '건 (2 정상), 남은 응답 ' + f.getResponses().length + '건');

  /* ── 4. 응답을 스프레드시트 한 개로 ── */
  try {
    var ss = SpreadsheetApp.create('로켓보안 폼 응답');
    e.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId());
    f.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId());
    Logger.log('응답 시트: ' + ss.getUrl());
  } catch (err) {
    Logger.log('응답 시트 연결 실패(폼은 정상): ' + err.message + ' → 각 폼 응답 탭의 "Sheets에 연결"을 누르세요');
  }

  /* ── 5. 게시 ── */
  [e, f].forEach(function (form) {
    try { form.setPublished(true); Logger.log(form.getTitle() + ': 게시됨'); }
    catch (err) { Logger.log(form.getTitle() + ': 자동 게시 불가 → 폼 우측 상단 게시 버튼'); }
  });
}

function removeUntitled_(form) {
  form.getItems().forEach(function (i) { if (i.getTitle() === '') form.deleteItem(i); });
}
