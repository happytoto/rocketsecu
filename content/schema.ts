import { z } from 'zod'

// 콘텐츠 스키마. 화면, 관리자 폼, 검증이 이 파일 하나를 같이 쓴다(SPEC 5절).
// 값을 다듬는 변환(trim, 기본값)을 넣지 않는다. 저장한 그대로가 화면에 나오고,
// 입력 타입과 출력 타입이 같아야 관리자 폼이 같은 스키마를 쓸 수 있다.

/** 확인되지 않은 값의 자리 표시. 화면은 이 값을 그대로 보여주거나 가린다. */
export const UNVERIFIED = '확인 필요'

export function isUnverified(value: string): boolean {
  return value.includes(UNVERIFIED)
}

/** 분해된 로켓의 부분. `core`는 공통 기능 자리이고 서비스에는 지정하지 않는다. */
export const ROCKET_MODULES = ['nose', 'shellLeft', 'shellRight', 'engine', 'core'] as const
export const SERVICE_MODULES = ['nose', 'shellLeft', 'shellRight', 'engine'] as const
export const CORE_FUNCTIONS = ['payment', 'auth', 'encryption', 'content'] as const
export const FORM_KINDS = ['inquiry', 'emergency', 'staffing', 'expert'] as const
export const BILLING_CYCLES = ['once', 'month', 'year'] as const
export const DOC_CATEGORIES = ['legal', 'guide', 'notice'] as const

export type RocketModule = (typeof ROCKET_MODULES)[number]
export type ServiceModule = (typeof SERVICE_MODULES)[number]
export type CoreFunction = (typeof CORE_FUNCTIONS)[number]
export type FormKind = (typeof FORM_KINDS)[number]
export type BillingCycle = (typeof BILLING_CYCLES)[number]
export type DocCategory = (typeof DOC_CATEGORIES)[number]

// ── 공통 조각 ────────────────────────────────────────────────

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
// 사이트 안 경로(`/cert`, `/response#apply`), 같은 화면의 칸(`#apply`), 바깥 주소는 https·mailto·tel만.
const HREF = /^(?:\/(?!\/)|#[^\s#]|https:\/\/|mailto:|tel:)/

const tidy = (value: string) => value === value.trim()

/** 한 줄 문구. 줄바꿈과 앞뒤 공백을 받지 않는다. */
const line = (max: number) =>
  z
    .string()
    .min(1)
    .max(max)
    .refine((value) => tidy(value) && !/[\r\n]/.test(value), '앞뒤 공백과 줄바꿈 없이 한 줄로 적는다')

/** 한 문단. 앞뒤 공백을 받지 않는다. */
const paragraph = (max: number) =>
  z.string().min(1).max(max).refine(tidy, '앞뒤 공백 없이 적는다')

const slug = z.string().regex(SLUG, '소문자, 숫자, 붙임표만 쓴다')
const href = z.string().regex(HREF, '사이트 안 경로이거나 https, mailto, tel 주소여야 한다')
const isoDate = z.string().regex(ISO_DATE, 'YYYY-MM-DD로 적는다')

const linkSchema = z.strictObject({
  label: line(30),
  href,
})

function unique<T>(values: readonly T[]): boolean {
  return new Set(values).size === values.length
}

// ── 신청 양식 ────────────────────────────────────────────────
// 입력 칸의 구성(이름, 연락처 등)은 양식 종류마다 코드가 정한다.
// 콘텐츠는 문구, 고르는 항목, 동의 안내만 가진다.

const formChoiceSchema = z.strictObject({
  name: z.string().regex(/^[a-z][A-Za-z0-9]*$/, '영문 이름으로 적는다'),
  label: line(30),
  multiple: z.boolean(),
  required: z.boolean(),
  options: z.array(line(40)).min(2).max(10).refine(unique, '같은 항목이 두 번 있다'),
})

const formSchema = z.strictObject({
  kind: z.enum(FORM_KINDS),
  /** 양식이 둘일 때 고르는 이름이자 양식 제목 */
  label: line(20),
  lead: paragraph(200).optional(),
  submitLabel: line(16),
  /** 적으면 안 되는 것 등 입력 전에 읽는 안내 */
  notice: paragraph(160),
  choices: z
    .array(formChoiceSchema)
    .max(4)
    .refine((choices) => unique(choices.map((choice) => choice.name)), '같은 name이 두 번 있다'),
  checklist: z
    .strictObject({
      title: line(30),
      items: z.array(paragraph(120)).min(1).max(5),
    })
    .optional(),
  /** 수집·이용 동의 안내. 보유 기간이 정해지지 않았으면 "확인 필요" */
  consent: z.strictObject({
    purpose: line(80),
    items: line(160),
    retention: line(80),
  }),
})

// ── site ─────────────────────────────────────────────────────

const businessSchema = z.strictObject({
  operator: line(120),
  representative: line(120),
  registrationNumber: line(120),
  mailOrderNumber: line(120),
  address: line(120),
  phone: line(120),
  email: line(120),
  privacyOfficer: line(120),
})

export const siteSchema = z.strictObject({
  id: z.literal('main'),
  brand: z.strictObject({
    name: line(20),
    latin: line(20),
    tagline: line(60),
    description: paragraph(160),
  }),
  /**
   * 헤더 메뉴. 항목은 여기 적지 않는다: services 문서를 order 순서로 그대로 쓴다
   * (서비스를 더하면 메뉴와 하단에 따라 나온다).
   */
  nav: z.strictObject({
    /** 메뉴의 이름(화면 낭독기)이자 하단 서비스 묶음의 제목 */
    label: line(20),
    /** 신청 버튼. 서비스 화면에서는 같은 문구로 그 화면의 신청 칸에 간다. */
    cta: linkSchema,
  }),
  /** 공개 화면 위에 얇게 두는 해킹대응 긴급 접수 바 */
  emergencyBar: z.strictObject({
    /** 바의 이름(화면 낭독기) */
    label: line(30),
    /** 좁은 화면에서도 보이는 앞머리. text와 이어 읽으면 한 문장이 된다. */
    title: line(20),
    /** 넓은 화면에서만 보이는 나머지 */
    text: line(60),
    cta: linkSchema,
  }),
  home: z.strictObject({
    /** 조립된 로켓 위의 제목 */
    hero: z.strictObject({
      title: line(40),
      lead: paragraph(140),
      scrollHint: line(40),
    }),
    /** 분해된 모듈 넷에 붙는 한 줄. 서비스 이름은 services 문서에서 읽는다. */
    modules: z
      .array(
        z.strictObject({
          module: z.enum(SERVICE_MODULES),
          service: slug,
          line: line(60),
        }),
      )
      .length(SERVICE_MODULES.length)
      .refine((items) => unique(items.map((item) => item.module)), '같은 모듈이 두 번 있다')
      .refine((items) => unique(items.map((item) => item.service)), '같은 서비스가 두 번 있다'),
    /** 코어: 공통 기능 네 가지가 고객에게 주는 것 */
    core: z.strictObject({
      title: line(40),
      lead: paragraph(160),
      items: z
        .array(
          z.strictObject({
            key: z.enum(CORE_FUNCTIONS),
            name: line(12),
            benefit: paragraph(120),
          }),
        )
        .length(CORE_FUNCTIONS.length)
        .refine((items) => unique(items.map((item) => item.key)), '같은 기능이 두 번 있다'),
    }),
    /** 다시 조립된 로켓 아래의 마지막 신청 칸 */
    closing: z.strictObject({
      eyebrow: line(30),
      title: line(40),
      lead: paragraph(160),
      /** 어느 서비스인지 모를 때 쓰는 일반 문의. 이 칸의 주인공이다. */
      form: formSchema,
      /** 서비스를 이미 정한 방문자를 그 서비스의 신청 칸으로 보내는 짧은 목록의 제목 */
      direct: z.strictObject({
        title: line(40),
      }),
      emergency: linkSchema,
    }),
  }),
  footer: z.strictObject({
    summary: paragraph(160),
    /** 서비스 밖의 링크 묶음(문서, 약관). 서비스 묶음은 services 문서에서 만든다. */
    groups: z
      .array(
        z.strictObject({
          title: line(20),
          links: z.array(linkSchema).min(1).max(8),
        }),
      )
      .max(4),
    notes: z.array(line(120)).max(4),
    copyright: line(60),
  }),
  /** 사업자 정보. 확인 전에는 "확인 필요"이고, 그런 칸은 화면에 내보이지 않는다. */
  business: businessSchema,
})

// ── services ─────────────────────────────────────────────────

const pricingSchema = z.discriminatedUnion('kind', [
  // 견적형: 가격을 적지 않는다.
  z.strictObject({
    kind: z.literal('quote'),
    note: paragraph(240),
    /** 아직 정하지 못한 것(예: 정가). 없으면 생략 */
    pending: line(120).optional(),
  }),
  // 정가형: products 문서의 ID를 가리킨다. 금액은 여기 적지 않는다.
  z.strictObject({
    kind: z.literal('products'),
    productIds: z.array(slug).min(1).max(6).refine(unique, '같은 상품이 두 번 있다'),
    note: paragraph(240),
  }),
])

const deadlineRuleSchema = z.strictObject({
  id: slug,
  /** 안 때부터 신고까지의 시간 */
  hours: z.number().int().positive().max(24 * 30),
  title: line(40),
  /** 입력 칸 이름. 예: "침해사고 발생을 안 일시" */
  startLabel: line(40),
  scope: paragraph(160),
  /** 하나라도 해당하면 신고 대상인 요건. 없으면 빈 배열 */
  conditions: z.array(line(120)).max(6),
  details: z.array(paragraph(320)).min(1).max(4),
  /** 근거 조항 이름. 기존 사이트 문구에 있던 것만 적는다. */
  laws: z.array(line(60)).min(1).max(4),
  channel: linkSchema,
})

const extraSchema = z.discriminatedUnion('kind', [
  // 해킹대응: 신고 시한 계산기
  z.strictObject({
    kind: z.literal('deadlineCalculator'),
    title: line(40),
    lead: paragraph(200),
    rules: z
      .array(deadlineRuleSchema)
      .min(1)
      .max(4)
      .refine((rules) => unique(rules.map((rule) => rule.id)), '같은 id가 두 번 있다'),
    disclaimer: paragraph(240),
  }),
  // 기술인력: 직무 네 영역
  z.strictObject({
    kind: z.literal('roles'),
    title: line(40),
    lead: paragraph(200),
    items: z
      .array(
        z.strictObject({
          title: line(24),
          body: paragraph(200),
          skills: z.array(line(40)).min(1).max(5),
        }),
      )
      .length(4),
  }),
])

export const serviceSchema = z.strictObject({
  /** 문서 ID이자 주소. `cert`면 `/cert` */
  id: slug,
  order: z.number().int().nonnegative(),
  name: line(16),
  summary: line(80),
  /** 이 서비스가 맡는 로켓 모듈 */
  module: z.enum(SERVICE_MODULES),
  seo: z.strictObject({
    title: line(60),
    description: paragraph(160),
  }),
  // 1. 모션
  motion: z.strictObject({
    title: line(40),
    labels: z.array(line(12)).min(2).max(5).refine(unique, '같은 라벨이 두 번 있다'),
    /** 움직임을 끈 화면과 화면 낭독기용 장면 설명 */
    posterAlt: line(100),
    cta: linkSchema,
  }),
  // 2. 이런 상황
  situations: z.strictObject({
    title: line(40),
    items: z
      .array(
        z.strictObject({
          title: line(60),
          body: paragraph(220),
        }),
      )
      .length(3),
  }),
  // 3. 진행 순서
  process: z.strictObject({
    title: line(40),
    steps: z
      .array(
        z.strictObject({
          title: line(24),
          body: paragraph(220),
        }),
      )
      .min(3)
      .max(4),
  }),
  // 4. 받는 것과 요금
  offer: z.strictObject({
    title: line(40),
    deliverables: z
      .array(
        z.strictObject({
          title: line(50),
          body: paragraph(160),
        }),
      )
      .min(1)
      .max(6),
    note: paragraph(200).optional(),
    pricing: pricingSchema,
  }),
  // 5. 신청
  apply: z.strictObject({
    title: line(40),
    lead: paragraph(200),
    forms: z
      .array(formSchema)
      .min(1)
      .max(2)
      .refine((forms) => unique(forms.map((form) => form.kind)), '같은 양식이 두 번 있다'),
  }),
  // 6. 선택 칸
  extra: extraSchema.optional(),
})

// ── products ─────────────────────────────────────────────────

export const productSchema = z.strictObject({
  /** 한번 정하면 바꾸지 않는 ID. 주문과 구독이 이 값을 저장한다. */
  id: slug,
  order: z.number().int().nonnegative(),
  service: slug,
  name: line(30),
  summary: line(100),
  /** 원 단위 정수. 합계는 `priceTotal`로 구한다. */
  price: z.strictObject({
    supply: z.number().int().nonnegative(),
    tax: z.number().int().nonnegative(),
  }),
  cycle: z.enum(BILLING_CYCLES),
  /** 가격이나 조건을 바꿔 게시할 때마다 1씩 올린다. */
  version: z.number().int().positive(),
  /** 실제 요금으로 확인했는지. false면 "확인 필요" 상태이고 결제에 쓰지 않는다. */
  verified: z.boolean(),
  includes: z.array(line(80)).min(1).max(6),
  prepare: paragraph(200),
  scope: paragraph(240),
  /** 관리자용 메모. 화면에 그리지 않는다. */
  memo: paragraph(240).optional(),
})

// ── docs ─────────────────────────────────────────────────────

const RAW_HTML = /<\/?[A-Za-z][^>]*>|<!--/
const MARKDOWN_LINK = /\]\(\s*([^)\s]+)/g

function markdownLinksAllowed(body: string): boolean {
  for (const match of body.matchAll(MARKDOWN_LINK)) {
    if (!HREF.test(match[1])) return false
  }
  return true
}

/** 마크다운 본문. 원시 HTML을 받지 않고, 링크 주소는 `href`와 같은 규칙을 따른다. */
const markdown = z
  .string()
  .min(1)
  .max(20000)
  .refine(tidy, '앞뒤 공백 없이 적는다')
  .refine((body) => !RAW_HTML.test(body), '원시 HTML은 받지 않는다')
  .refine(markdownLinksAllowed, '링크는 사이트 안 경로이거나 https, mailto, tel 주소여야 한다')

export const docSchema = z
  .strictObject({
    /** 문서 ID이자 slug. `/docs/[slug]`, 약관과 처리방침은 `/terms`, `/privacy` */
    id: slug,
    title: line(60),
    category: z.enum(DOC_CATEGORIES),
    summary: paragraph(200),
    /** 관련 서비스 ID. 서비스 화면이 이 값으로 가이드를 찾는다. */
    service: slug.optional(),
    /** 판별 가능한 버전. 약관과 처리방침은 반드시 둔다. */
    version: line(30).optional(),
    /** 시행일. 정해지지 않았으면 "확인 필요" */
    effectiveDate: z.union([isoDate, z.literal(UNVERIFIED)]).optional(),
    updatedAt: isoDate,
    /** 확정 전에 확인할 것. 관리자용이고 화면에 그리지 않는다. */
    pending: z.array(paragraph(240)).max(20).optional(),
    body: markdown,
  })
  .refine((doc) => doc.category !== 'legal' || (doc.version !== undefined && doc.effectiveDate !== undefined), {
    message: '약관과 처리방침에는 version과 effectiveDate가 있어야 한다',
    path: ['version'],
  })

// ── 컬렉션 ───────────────────────────────────────────────────

export const collections = {
  site: siteSchema,
  services: serviceSchema,
  products: productSchema,
  docs: docSchema,
} as const

export type Collection = keyof typeof collections
export const COLLECTIONS = Object.keys(collections) as Collection[]

export type Site = z.infer<typeof siteSchema>
export type Service = z.infer<typeof serviceSchema>
export type Product = z.infer<typeof productSchema>
export type Doc = z.infer<typeof docSchema>
export type Link = z.infer<typeof linkSchema>
export type ApplyForm = z.infer<typeof formSchema>
export type ServicePricing = z.infer<typeof pricingSchema>
export type ServiceExtra = z.infer<typeof extraSchema>
export type DeadlineRule = z.infer<typeof deadlineRuleSchema>

export type ContentOf<C extends Collection> = z.infer<(typeof collections)[C]>

/** 공급가와 세액을 더한 결제 금액(원) */
export function priceTotal(price: Product['price']): number {
  return price.supply + price.tax
}
