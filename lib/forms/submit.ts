// 검증을 통과한 신청을 넘기는 자리.
//
// S1(미리보기)에서는 아무것도 저장하거나 보내지 않고 `preview`를 돌려준다.
// S2에서 접수 저장을 열 때 이 파일의 `submitApplication` 하나를 서버 액션으로 바꾼다
// (서버에서 `checkForm`으로 다시 검사하고, 암호화해 저장한 뒤 접수번호를 돌려준다).
// 양식 부품은 이 함수의 결과만 보고 화면을 바꾸므로 부품 코드는 그대로다.

import type { FormKind } from '@/content/schema'
import type { FormValues } from './schema'

export interface Submission {
  kind: FormKind
  /** 어느 화면의 양식인지. 서비스 화면이면 서비스 ID, 첫 화면이면 `home` */
  source: string
  values: FormValues
}

export type SubmitResult =
  /** 미리보기: 접수하지 않았다 */
  | { status: 'preview' }
  /** 접수했다(S2부터) */
  | { status: 'received'; receipt: string }
  /** 접수하지 못했다(S2부터). message는 방문자에게 보여줄 말 */
  | { status: 'failed'; message: string }

export type SubmitAction = (submission: Submission) => Promise<SubmitResult>

export const submitApplication: SubmitAction = async () => ({ status: 'preview' })
