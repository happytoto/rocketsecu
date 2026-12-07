import { readFileSync } from 'node:fs'
import path from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { DocArticle } from '@/components/docs/DocArticle'
import { DocList, groupDocs } from '@/components/docs/DocList'
import { DocToc } from '@/components/docs/DocToc'
import {
  CATEGORY_LABEL,
  docMetadata,
  docPath,
  effectiveDate,
  formatDate,
  hasFixedPath,
  isDraft,
  publicSummary,
} from '@/components/docs/doc-info'
import { loadDocView } from '@/components/docs/load-doc'
import { UNVERIFIED, type Doc } from '@/content/schema'
import { getContent, listContent } from '@/lib/content'

const root = path.resolve(import.meta.dirname, '../..')

const guide: Doc = {
  id: 'first-hour',
  title: '처음 한 시간',
  category: 'guide',
  summary: '사고를 알고 한 시간 안에 할 일입니다.',
  service: 'response',
  updatedAt: '2026-12-07',
  body: '첫 문단\n\n## 처음 15분\n\n### 분리하세요\n\n본문 [해킹대응](/response)\n\n## 1시간 안에\n\n본문',
}

const services = [
  { id: 'cert', name: '보안인증컨설팅' },
  { id: 'response', name: '해킹대응' },
  { id: 'check', name: '취약점점검' },
  { id: 'talent', name: '기술인력' },
]

const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
const header = (html: string) => /<header[\s\S]*?<\/header>/.exec(html)?.[0] ?? ''
const hrefs = (html: string) => [...html.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map((match) => match[1])

describe('문서 주소', () => {
  it('약관과 처리방침은 고정 주소 하나, 나머지는 /docs 아래다', () => {
    expect(docPath('terms')).toBe('/terms')
    expect(docPath('privacy')).toBe('/privacy')
    expect(docPath('ransomware')).toBe('/docs/ransomware')
    expect(hasFixedPath('terms')).toBe(true)
    expect(hasFixedPath('ransomware')).toBe(false)
    // 객체가 물려받은 이름을 문서 ID로 착각하지 않는다.
    expect(hasFixedPath('toString')).toBe(false)
    expect(docPath('constructor')).toBe('/docs/constructor')
  })

  it('고정 주소 문서가 시드에 있다', async () => {
    expect((await getContent('docs', 'terms'))?.category).toBe('legal')
    expect((await getContent('docs', 'privacy'))?.category).toBe('legal')
  })

  it('문서와 묶인 서비스를 함께 읽고, 없는 문서는 null이다', async () => {
    const view = await loadDocView('ransomware')
    expect(view?.doc.title).toBe('공유 폴더의 파일이 갑자기 열리지 않을 때')
    expect(view?.service).toEqual({ name: '해킹대응', href: '/response' })
    expect((await loadDocView('terms'))?.service).toBeNull()
    expect(await loadDocView('no-such-doc')).toBeNull()
    expect(await loadDocView('__proto__')).toBeNull()
  })
})

describe('표시 규칙', () => {
  it('날짜는 년, 월, 일로 적는다', () => {
    expect(formatDate('2026-12-07')).toBe('2026년 12월 7일')
    expect(formatDate('2027-01-01')).toBe('2027년 1월 1일')
  })

  it('확인할 것이 남았거나 시행일이 정해지지 않았으면 초안이다', () => {
    expect(isDraft(guide)).toBe(false)
    expect(isDraft({ ...guide, pending: [] })).toBe(false)
    expect(isDraft({ ...guide, pending: ['시행일.'] })).toBe(true)
    expect(isDraft({ ...guide, effectiveDate: UNVERIFIED })).toBe(true)
    expect(isDraft({ ...guide, effectiveDate: '2027-01-01' })).toBe(false)
  })

  it('확인 전 자리 표시는 시행일과 요약으로 내보내지 않는다', () => {
    expect(effectiveDate({ ...guide, effectiveDate: UNVERIFIED })).toBeNull()
    expect(effectiveDate({ ...guide, effectiveDate: '2027-01-01' })).toBe('2027-01-01')
    expect(effectiveDate(guide)).toBeNull()
    expect(publicSummary(guide)).toBe(guide.summary)
    expect(publicSummary({ ...guide, summary: `초안이며 ${UNVERIFIED} 항목이 남아 있습니다.` })).toBeNull()
    expect(docMetadata({ ...guide, summary: `${UNVERIFIED} 항목` })).toEqual({
      title: '처음 한 시간',
      description: '로켓시큐 처음 한 시간',
    })
    expect(docMetadata(guide)).toEqual({ title: guide.title, description: guide.summary })
  })
})

describe('목차 부품', () => {
  const items = [
    { id: '처음-15분', text: '처음 15분', level: 2 as const },
    { id: '분리하세요', text: '분리하세요', level: 3 as const },
  ]
  const html = renderToStaticMarkup(<DocToc items={items} />)

  it('접힌 목록과 옆에 붙는 목록에 같은 링크를 넣는다', () => {
    expect(html.match(/<nav\b[^>]*aria-label="목차"/g)).toHaveLength(2)
    expect(html).toContain('<details><summary')
    expect(html).not.toContain('<details open')
    expect(hrefs(html)).toEqual(['#처음-15분', '#분리하세요', '#처음-15분', '#분리하세요'])
    expect(text(html)).toContain('목차 2개 항목')
  })
})

describe('문서 한 편', () => {
  it('가이드: 분류와 서비스, 제목, 요약, 고친 날, 목차, 본문, 서비스로 가는 버튼', () => {
    const html = renderToStaticMarkup(<DocArticle doc={guide} service={{ name: '해킹대응', href: '/response' }} />)
    expect(html).toMatch(/^<main\b/)
    expect(html).toMatch(/<article\b[^>]*aria-labelledby="doc-title"/)
    expect(html).toContain('<h1 id="doc-title"')
    expect(html.match(/<h1\b/g)).toHaveLength(1)
    const head = text(header(html))
    expect(head).toContain('가이드 · 해킹대응')
    expect(head).toContain('처음 한 시간')
    expect(head).toContain(guide.summary)
    expect(head).toContain('고친 날')
    expect(header(html)).toContain('<time dateTime="2026-12-07">2026년 12월 7일</time>')
    expect(head).not.toContain('버전')
    expect(head).not.toContain('시행일')
    expect(html).not.toContain('role="note"')
    expect(html).toContain('<h2 id="처음-15분">처음 15분</h2>')
    expect(html).toContain('<h3 id="분리하세요">분리하세요</h3>')
    expect(hrefs(html)).toEqual([
      '#처음-15분',
      '#분리하세요',
      '#1시간-안에',
      '#처음-15분',
      '#분리하세요',
      '#1시간-안에',
      '/response',
      '/response',
      '/docs',
    ])
    expect(text(html)).toContain('해킹대응 서비스 보기')
  })

  it('제목이 둘보다 적으면 목차를 두지 않는다', () => {
    const html = renderToStaticMarkup(<DocArticle doc={{ ...guide, body: '문단\n\n## 하나뿐인 제목\n\n문단' }} />)
    expect(html).not.toContain('aria-label="목차"')
    expect(text(header(html))).toContain('가이드')
    expect(hrefs(html)).toEqual(['/docs'])
  })

  it.each(['terms', 'privacy'])('%s: 버전, 시행일, 고친 날을 보이고 확정 전 초안임을 알린다', async (id) => {
    const doc = await getContent('docs', id)
    if (!doc) throw new Error(`${id} 문서가 없다`)
    expect(doc.effectiveDate).toBe(UNVERIFIED)
    expect(doc.pending?.length).toBeGreaterThan(0)

    const html = renderToStaticMarkup(<DocArticle doc={doc} />)
    const head = header(html)
    const headText = text(head)
    expect(headText).toContain(CATEGORY_LABEL.legal)
    expect(headText).toContain(`버전 ${doc.version}`)
    expect(headText).toContain('시행일 확정한 뒤 알립니다')
    expect(headText).toContain(`고친 날 ${formatDate(doc.updatedAt)}`)
    expect(head).toContain('role="note"')
    // 확정 전이라는 사실은 제목 칸에서 한 번만 알린다.
    expect(headText).toContain('시행 전 문서입니다')
    expect(text(html).split('시행 전 문서입니다').length).toBe(2)
    expect(text(html)).not.toMatch(/초안입니다|통합 사이트용/)
    // 확인 전 자리 표시와 관리자용 메모는 제목 칸에 나오지 않는다.
    expect(headText).not.toContain(UNVERIFIED)
    for (const memo of doc.pending ?? []) expect(html).not.toContain(memo)
    expect(html).not.toContain('legacy/')
  })

  it('시행일이 정해진 약관은 날짜를 적고 초안 안내를 뺀다', () => {
    const legal: Doc = { ...guide, category: 'legal', service: undefined, version: '2027-01-01.1', effectiveDate: '2027-01-01' }
    const html = renderToStaticMarkup(<DocArticle doc={legal} />)
    const head = header(html)
    expect(text(head)).toContain('버전 2027-01-01.1')
    expect(head).toContain('<time dateTime="2027-01-01">2027년 1월 1일</time>')
    expect(head).not.toContain('role="note"')
    // 약관과 방침은 요약을 제목 칸에 싣지 않는다.
    expect(text(head)).not.toContain(guide.summary)
  })
})

describe('문서 목록', () => {
  it('가이드, 공지, 약관 순서로 묶고 빈 분류는 뺀다', async () => {
    const docs = await listContent('docs')
    const groups = groupDocs(docs, services)
    expect(groups.map((group) => group.category)).toEqual(['guide', 'legal'])
    // 가이드는 서비스 순서, 약관과 방침은 약관이 먼저다.
    expect(groups[0].docs.map((doc) => doc.service)).toEqual(['cert', 'response', 'response', 'check'])
    expect(groups[1].docs.map((doc) => doc.id)).toEqual(['terms', 'privacy'])
    expect(groupDocs([{ ...guide, category: 'notice', service: undefined }], services).map((group) => group.category)).toEqual([
      'notice',
    ])
  })

  it('문서마다 주소 하나로 잇고, 확인 전 자리 표시를 내보내지 않는다', async () => {
    const docs = await listContent('docs')
    const html = renderToStaticMarkup(<DocList docs={docs} services={services} />)
    expect(hrefs(html).sort()).toEqual(docs.map((doc) => docPath(doc.id)).sort())
    expect(hrefs(html)).not.toContain('/docs/terms')
    expect(html.match(/<h2\b/g)).toHaveLength(2)
    expect(html.match(/<h3\b/g)).toHaveLength(docs.length)
    expect(text(html)).not.toContain(UNVERIFIED)
    expect(text(html)).toContain('해킹대응')
    expect(text(html)).toContain('2026-12-07-draft.1')
  })
})

describe('인쇄용 스타일', () => {
  const css = readFileSync(path.join(root, 'components/docs/DocArticle.module.css'), 'utf8')
  const print = css.slice(css.indexOf('@media print'))

  it('문서 화면에서만 토큰을 밝은 바탕과 검은 글자로 바꾼다', () => {
    expect(print).toContain(':root:has(.article)')
    expect(print).toMatch(/color-scheme:\s*light/)
    expect(print).toMatch(/--bg:\s*Canvas;/)
    expect(print).toMatch(/--ink:\s*CanvasText;/)
    expect(print).toContain('body:has(.article) > footer')
  })

  it('목차와 아래 버튼을 숨기고, 바깥 링크의 주소를 적는다', () => {
    const toc = readFileSync(path.join(root, 'components/docs/DocToc.module.css'), 'utf8')
    const prose = readFileSync(path.join(root, 'components/docs/Prose.module.css'), 'utf8')
    expect(toc.slice(toc.indexOf('@media print'))).toMatch(/\.toc\s*{\s*display:\s*none/)
    expect(print).toMatch(/\.more\s*{\s*display:\s*none/)
    expect(prose.slice(prose.indexOf('@media print'))).toContain("content: ' (' attr(href) ')'")
  })
})
