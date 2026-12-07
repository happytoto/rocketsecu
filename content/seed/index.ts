import type { Collection } from '../schema'

import siteMain from './site/main.json'

import serviceCert from './services/cert.json'
import serviceCheck from './services/check.json'
import serviceResponse from './services/response.json'
import serviceTalent from './services/talent.json'

import productResponseAnnual from './products/response-annual.json'
import productResponseMonthly from './products/response-monthly.json'
import productResponseTriage from './products/response-triage.json'

import docCheckScope from './docs/check-scope.json'
import docEvidenceHandoff from './docs/evidence-handoff.json'
import docPrivacy from './docs/privacy.json'
import docPrivacyPolicyReview from './docs/privacy-policy-review.json'
import docRansomware from './docs/ransomware.json'
import docTerms from './docs/terms.json'

// 1단계의 콘텐츠 원본. 문서 하나가 파일 하나다(`<컬렉션>/<문서 ID>.json`).
// 파일을 더하면 여기에도 등록한다. 빠뜨리면 `tests/unit/content.test.ts`가 잡는다.
// 값은 검증 전이므로 unknown으로 둔다. 읽을 때 `lib/content.ts`가 스키마로 확인한다.
export const seed: Record<Collection, Record<string, unknown>> = {
  site: {
    main: siteMain,
  },
  services: {
    cert: serviceCert,
    response: serviceResponse,
    check: serviceCheck,
    talent: serviceTalent,
  },
  products: {
    'response-triage': productResponseTriage,
    'response-monthly': productResponseMonthly,
    'response-annual': productResponseAnnual,
  },
  docs: {
    terms: docTerms,
    privacy: docPrivacy,
    ransomware: docRansomware,
    'evidence-handoff': docEvidenceHandoff,
    'check-scope': docCheckScope,
    'privacy-policy-review': docPrivacyPolicyReview,
  },
}
