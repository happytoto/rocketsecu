import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { listContent } from '@/lib/content'
import {
  ALLOWED_ELEMENTS,
  createSlugger,
  extractToc,
  headingSlug,
  renderMarkdown,
  safeHref,
} from '@/lib/markdown'

const html = (source: string) => renderToStaticMarkup(renderMarkdown(source).body)
const tagsIn = (markup: string) => [...new Set([...markup.matchAll(/<([a-z][a-z0-9]*)\b/g)].map((match) => match[1]))]
const idsIn = (markup: string) => [...markup.matchAll(/<h[2-4] id="([^"]+)"/g)].map((match) => match[1])

describe('링크 주소 검사', () => {
  it.each([
    ['https://example.com/a?b=1#c', 'https://example.com/a?b=1#c'],
    ['HTTPS://example.com', 'HTTPS://example.com'],
    ['mailto:help@example.com', 'mailto:help@example.com'],
    ['tel:118', 'tel:118'],
    ['/response#apply', '/response#apply'],
    ['/', '/'],
    ['#apply', '#apply'],
    ['#1-처리-목적과-항목', '#1-처리-목적과-항목'],
    ['  /docs/ransomware  ', '/docs/ransomware'],
  ])('받는다: %s', (input, expected) => {
    expect(safeHref(input)).toBe(expected)
  })

  it.each([
    'javascript:alert(1)',
    'JavaScript:alert(1)',
    ' javascript:alert(1)',
    'java\tscript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    'http://example.com',
    'ftp://example.com',
    '//evil.example',
    '/\\evil.example',
    '/\t/evil.example',
    '/\n/evil.example',
    'https:evil.example',
    'https:///evil.example',
    'mailto:',
    'docs/relative',
    'evil.example',
    '',
    '   ',
  ])('받지 않는다: %j', (input) => {
    expect(safeHref(input)).toBeNull()
  })

  it('문자열이 아니면 받지 않는다', () => {
    expect(safeHref(undefined)).toBeNull()
    expect(safeHref(null)).toBeNull()
    expect(safeHref(['https://example.com'])).toBeNull()
  })
})

describe('본문 정화', () => {
  it('스크립트 태그를 그리지 않는다', () => {
    const markup = html('앞 문장\n\n<script>alert("x")</script>\n\n뒤 문장 <script>alert(1)</script> 끝')
    expect(markup).not.toMatch(/<script/i)
    expect(markup).not.toContain('&lt;script')
    expect(markup).toContain('앞 문장')
    expect(markup).toContain('끝')
  })

  it('원시 HTML 덩어리는 통째로 빼고, 문장 안의 태그는 태그만 뺀다', () => {
    const markup = html(
      [
        '<div class="x" onclick="alert(1)">덩어리</div>',
        '',
        '<iframe src="https://evil.example"></iframe>',
        '',
        '문장 안의 <b onmouseover="alert(1)">굵은</b> 글자와 <img src=x onerror=alert(1)> 그림',
        '',
        '<!-- 주석 -->',
        '',
        '<style>body { display: none }</style>',
      ].join('\n'),
    )
    expect(markup.trim()).toBe('<p>문장 안의 굵은 글자와  그림</p>')
  })

  it('이벤트 속성과 style 속성이 남지 않는다', () => {
    const markup = html(
      '<a href="/" onclick="alert(1)">링크</a> [글자](/cert "제목") <span style="color:red" onload="x()">색</span>',
    )
    expect(markup).not.toMatch(/\son[a-z]+=/i)
    expect(markup).not.toContain('style=')
    expect(markup).toContain('<a href="/cert" title="제목">글자</a>')
  })

  it.each([
    ['javascript:alert(1)'],
    ['JAVASCRIPT:alert(1)'],
    ['data:text/html;base64,PHNjcmlwdD4='],
    ['vbscript:x'],
    ['http://example.com'],
    ['//evil.example/path'],
  ])('허용하지 않는 링크는 글자만 남긴다: %s', (href) => {
    const markup = html(`앞 [누르는 **글자**](${href}) 뒤`)
    expect(markup).toBe('<p>앞 누르는 <strong>글자</strong> 뒤</p>')
  })

  it('꺾쇠 자동 링크와 주소만 적은 링크도 같은 검사를 받는다', () => {
    expect(html('<javascript:alert(1)>')).not.toContain('<a')
    expect(html('<http://example.com>')).toBe('<p>http://example.com</p>')
    expect(html('www.example.com 참고')).toBe('<p>www.example.com 참고</p>')
    expect(html('https://example.com/a 참고')).toBe(
      '<p><a href="https://example.com/a" rel="noopener noreferrer">https://example.com/a</a> 참고</p>',
    )
  })

  it('참조 방식 링크도 걸러진다', () => {
    const markup = html('[글자][나쁜]\n\n[나쁜]: javascript:alert(1)')
    expect(markup).toBe('<p>글자</p>')
  })

  it('바깥 링크에는 rel을 붙이고, 사이트 안 링크와 메일, 전화에는 붙이지 않는다', () => {
    const markup = html(
      '[밖](https://example.com) [안](/response#apply) [칸](#apply) [메일](mailto:help@example.com) [전화](tel:118)',
    )
    expect(markup).toBe(
      '<p>' +
        '<a href="https://example.com" rel="noopener noreferrer">밖</a> ' +
        '<a href="/response#apply">안</a> ' +
        '<a href="#apply">칸</a> ' +
        '<a href="mailto:help@example.com">메일</a> ' +
        '<a href="tel:118">전화</a>' +
        '</p>',
    )
  })

  it('한글이 든 바깥 주소는 인쇄용으로 읽을 수 있는 모양을 함께 둔다', () => {
    const markup = html('[법령](https://www.law.go.kr/법령/전자상거래법)')
    expect(markup).toBe(
      '<p><a href="https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EC%A0%84%EC%9E%90%EC%83%81%EA%B1%B0%EB%9E%98%EB%B2%95" ' +
        'rel="noopener noreferrer" data-print-href="https://www.law.go.kr/법령/전자상거래법">법령</a></p>',
    )
    // 풀 수 없는 부호가 있으면 그대로 두고 인쇄용 속성을 붙이지 않는다.
    expect(html('[깨진 부호](https://example.com/%E0%A4%A)')).toBe(
      '<p><a href="https://example.com/%E0%A4%25A" rel="noopener noreferrer">깨진 부호</a></p>',
    )
  })

  it('이미지는 그리지 않고 대체 글자만 남긴다', () => {
    const markup = html('![분해된 로켓](https://example.com/rocket.png) 설명 ![](/x.png)')
    expect(markup).toBe('<p>분해된 로켓 설명 </p>')
    expect(html('[![그림](/a.png)](javascript:alert(1))')).toBe('<p>그림</p>')
  })

  it('허용 목록 밖의 요소는 나오지 않는다', () => {
    const source = [
      '# 큰 제목',
      '## 제목',
      '### 작은 제목',
      '#### 더 작은 제목',
      '##### 다섯째',
      '###### 여섯째',
      '문단 **굵게** *기울여* ~~지움~~ `코드` 줄  \n바꿈',
      '',
      '> 인용',
      '',
      '- 목록',
      '- [ ] 할 일',
      '',
      '1. 번호',
      '',
      '| 가 | 나 |',
      '|---|---:|',
      '| 1 | 2 |',
      '',
      '```js',
      'const a = 1',
      '```',
      '',
      '---',
      '',
      '각주[^1]',
      '',
      '[^1]: 각주 내용',
      '',
      '<details><summary>접기</summary>안</details>',
      '',
      '![그림](/a.png)',
    ].join('\n')
    const markup = html(source)
    const allowed = new Set<string>([...ALLOWED_ELEMENTS, 'div'])
    expect(tagsIn(markup).filter((tag) => !allowed.has(tag))).toEqual([])
    for (const tag of ['h2', 'h3', 'h4', 'p', 'ul', 'ol', 'li', 'strong', 'em', 'del', 'blockquote', 'table', 'code', 'pre', 'hr', 'br']) {
      expect(markup, tag).toContain(`<${tag}`)
    }
    // div는 표를 감싸는 한 곳에만 쓴다.
    expect(markup.match(/<div\b[^>]*>/g)).toEqual(['<div data-md="table" role="region" aria-label="표" tabindex="0">'])
  })

  it('h1은 h2로, h5와 h6은 h4로 맞춘다', () => {
    const markup = html('# 하나\n\n##### 다섯\n\n###### 여섯')
    expect(markup).toBe('<h2 id="하나">하나</h2>\n<h4 id="다섯">다섯</h4>\n<h4 id="여섯">여섯</h4>')
  })

  it('표는 옆으로 밀 수 있는 칸으로 감싸고 정렬을 지킨다', () => {
    const markup = html('| 기록 | 기간 |\n|---|---:|\n| 계약 | 5년 |')
    expect(markup).toMatch(/^<div data-md="table" role="region" aria-label="표" tabindex="0"><table>/)
    expect(markup).toContain('<th>기록</th>')
    expect(markup).toContain('<td style="text-align:right">5년</td>')
  })
})

describe('제목 id', () => {
  it.each([
    ['처음 15분', '처음-15분'],
    ['1. 처리 목적과 항목', '1-처리-목적과-항목'],
    ['외부 결제창과 외부 로그인', '외부-결제창과-외부-로그인'],
    ['  FAQ & Q/A  ', 'faq-q-a'],
    ['OWASP ASVS 5.0.0', 'owasp-asvs-5-0-0'],
    ['「개인정보 보호법」 제30조', '개인정보-보호법-제30조'],
    ['ＡＢＣ　전각', 'abc-전각'],
    ['!!!', 'section'],
    ['', 'section'],
  ])('%j → %s', (text, expected) => {
    expect(headingSlug(text)).toBe(expected)
  })

  it('같은 제목이 또 나오면 번호를 붙인다', () => {
    const slug = createSlugger([])
    expect([slug('보존할 것'), slug('보존할 것'), slug('보존할 것'), slug('보존할 것 2')]).toEqual([
      '보존할-것',
      '보존할-것-2',
      '보존할-것-3',
      '보존할-것-2-2',
    ])
  })

  it('화면 틀이 쓰는 id와 겹치지 않는다', () => {
    const markup = html('## Content\n\n## Apply\n\n## doc title')
    expect(idsIn(markup)).toEqual(['content-2', 'apply-2', 'doc-title-2'])
  })

  it('본문에 붙은 id는 겹치지 않고, 제목 안의 꾸밈과 링크는 글자만 센다', () => {
    const markup = html('## 하지 말 것\n\n### **하지** 말 것\n\n## [하지 말 것](/cert)\n\n#### `코드` 제목')
    expect(idsIn(markup)).toEqual(['하지-말-것', '하지-말-것-2', '하지-말-것-3', '코드-제목'])
    expect(markup).toContain('<h2 id="하지-말-것-3"><a href="/cert">하지 말 것</a></h2>')
  })
})

describe('목차', () => {
  const source = [
    '첫 문단',
    '',
    '## 처음 15분',
    '### 의심 장비의 네트워크를 분리하세요',
    '#### 목차에 넣지 않는 제목',
    '## 1시간 안에',
    '### **백업**부터 [보호](/response)하세요',
    '## 처음 15분',
    '',
    '```',
    '## 코드 안의 줄은 제목이 아니다',
    '```',
  ].join('\n')

  it('h2와 h3만 순서대로 뽑는다', () => {
    expect(extractToc(source)).toEqual([
      { id: '처음-15분', text: '처음 15분', level: 2 },
      { id: '의심-장비의-네트워크를-분리하세요', text: '의심 장비의 네트워크를 분리하세요', level: 3 },
      { id: '1시간-안에', text: '1시간 안에', level: 2 },
      { id: '백업부터-보호하세요', text: '백업부터 보호하세요', level: 3 },
      { id: '처음-15분-2', text: '처음 15분', level: 2 },
    ])
  })

  it('목차의 id가 본문 제목의 id와 같다', () => {
    const { body, toc } = renderMarkdown(source)
    const markup = renderToStaticMarkup(body)
    const headingIds = [...markup.matchAll(/<h[23] id="([^"]+)"/g)].map((match) => match[1])
    expect(toc.map((item) => item.id)).toEqual(headingIds)
    expect(new Set(idsIn(markup)).size).toBe(idsIn(markup).length)
  })

  it('제목이 없으면 빈 목차다', () => {
    expect(extractToc('문단 하나')).toEqual([])
  })

  it('부를 때마다 처음부터 센다', () => {
    expect(extractToc('## 같은 제목')).toEqual(extractToc('## 같은 제목'))
  })
})

describe('시드 문서', () => {
  it('모든 문서가 그려지고, 목차 id가 본문에 있으며, 허용 목록 밖의 요소가 없다', async () => {
    const docs = await listContent('docs')
    expect(docs.length).toBeGreaterThanOrEqual(6)
    const allowed = new Set<string>([...ALLOWED_ELEMENTS, 'div'])
    for (const doc of docs) {
      const { body, toc } = renderMarkdown(doc.body)
      const markup = renderToStaticMarkup(body)
      expect(toc.length, doc.id).toBeGreaterThanOrEqual(2)
      expect(tagsIn(markup).filter((tag) => !allowed.has(tag)), doc.id).toEqual([])
      const ids = idsIn(markup)
      expect(new Set(ids).size, doc.id).toBe(ids.length)
      for (const item of toc) expect(ids, `${doc.id} ${item.id}`).toContain(item.id)
      // 시드 본문의 링크는 스키마가 이미 걸렀다. 그릴 때 사라지는 링크가 없어야 한다.
      const linksInSource = [...doc.body.matchAll(/\]\(/g)].length
      expect([...markup.matchAll(/<a /g)].length, doc.id).toBe(linksInSource)
    }
  })
})
