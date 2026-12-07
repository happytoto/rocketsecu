// 양식 부품이 쓰는 짧은 화면 글자. 양식마다 다른 문구(제목, 안내, 고르는 항목, 동의 내용)는 콘텐츠에서 읽는다.

export const FORM_COPY = {
  optional: '선택',
  multiple: '여러 개 선택',
  consentTitle: '개인정보 수집·이용 동의',
  consentCheck: '위 내용을 확인했고 동의합니다',
  consentRefuse: '동의하지 않으면 접수할 수 없습니다.',
  privacyLink: '개인정보처리방침 보기',
  sending: '보내는 중',
  preview: {
    title: '미리보기에서는 접수되지 않습니다',
    body: '입력한 내용은 저장하거나 전송하지 않았습니다.',
  },
  received: {
    title: '접수했습니다',
    receipt: '접수번호',
  },
  failed: {
    title: '접수하지 못했습니다',
  },
} as const
