// 양식의 검증 오류 문구. 화면과 서버 저장이 같은 문구를 쓴다.

/** 받침이 있으면 "을", 없으면 "를". 한글로 끝나지 않으면 "을(를)". */
export function objectParticle(word: string): string {
  const code = word.charCodeAt(word.length - 1)
  if (code < 0xac00 || code > 0xd7a3) return '을(를)'
  return (code - 0xac00) % 28 === 0 ? '를' : '을'
}

export const FORM_MESSAGES = {
  required: (label: string) => `${label}${objectParticle(label)} 적어 주세요.`,
  tooShort: (label: string, min: number) => `${label}${objectParticle(label)} ${min}자 이상 적어 주세요.`,
  tooLong: (label: string, max: number) => `${label}${objectParticle(label)} ${max}자 안으로 줄여 주세요.`,
  contact: '전화번호나 이메일 형식으로 적어 주세요.',
  phone: '전화번호 형식으로 적어 주세요.',
  email: '이메일 형식으로 적어 주세요.',
  chooseOne: (label: string) => `${label}${objectParticle(label)} 골라 주세요.`,
  chooseSome: (label: string) => `${label}${objectParticle(label)} 하나 이상 골라 주세요.`,
  unknownOption: '목록에 있는 항목을 골라 주세요.',
  consent: '동의해야 접수할 수 있습니다.',
  invalid: '입력한 값을 다시 확인해 주세요.',
} as const
