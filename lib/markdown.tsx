import type { ReactElement } from 'react'
import Markdown, { type Components, type Options } from 'react-markdown'
import remarkGfm from 'remark-gfm'

// 문서 본문 마크다운을 그리는 규칙(SPEC 5절). 공개 화면과 관리자 미리보기가 이 파일 하나를 같이 쓴다.
// - 원시 HTML은 그리지 않는다.
// - 아래 허용 요소만 그린다. 그 밖의 요소는 껍데기를 벗기고 글자만 남긴다.
// - 링크 주소는 `safeHref`를 통과한 것만 남긴다. 나머지는 글자만 남긴다.
// - 이미지는 그리지 않고 대체 글자만 남긴다(S2에서 파일 올리기가 생기면 다시 정한다).
// - 제목은 h2~h4로 맞추고, 글자에서 만든 id를 붙인다. 목차는 같은 id를 쓴다.
// 서버와 브라우저 양쪽에서 돈다. 화면 꾸밈은 여기 없고 `components/docs/Prose`가 맡는다.

/** 본문에 그리는 요소. 여기 없는 요소는 화면에 나오지 않는다. */
export const ALLOWED_ELEMENTS = [
  'h2',
  'h3',
  'h4',
  'p',
  'ul',
  'ol',
  'li',
  'a',
  'strong',
  'em',
  'del',
  'blockquote',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'code',
  'pre',
  'hr',
  'br',
] as const

/** 화면 틀이 이미 쓰는 id. 제목 id가 이 값과 겹치지 않게 한다. */
export const RESERVED_IDS = ['content', 'apply', 'doc-title'] as const

export type TocItem = {
  id: string
  text: string
  level: 2 | 3
}

export type RenderedMarkdown = {
  /** 본문. 꾸밈 없는 요소만 들어 있다. */
  body: ReactElement
  /** 본문의 h2와 h3. 본문에 붙은 id와 같은 값을 가진다. */
  toc: TocItem[]
}

/**
 * 링크 주소 검사. 통과하면 다듬은 주소를, 아니면 null을 준다.
 * 허용: `https://`, `mailto:`, `tel:`, 사이트 안 경로(`/`로 시작, `//`는 제외), 같은 화면의 위치(`#`).
 */
export function safeHref(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const href = raw.trim()
  if (href === '') return null
  // 브라우저는 주소 안의 탭과 줄바꿈을 지우고 역빗금을 빗금으로 읽는다. `/\evil.com`이 `//evil.com`이 되지 않게 막는다.
  if (/[\u0000- \u007f\\]/.test(href)) return null
  if (href.startsWith('#')) return href
  if (href.startsWith('/')) return href.startsWith('//') ? null : href
  if (/^https:\/\/[^/]/i.test(href)) return href
  if (/^(?:mailto|tel):[^/]/i.test(href)) return href
  return null
}

function isExternal(href: string): boolean {
  return /^https:/i.test(href)
}

function readableHref(href: string): string {
  try {
    return decodeURI(href)
  } catch {
    return href
  }
}

/** 제목 글자를 id로 바꾼다. 한글과 숫자는 그대로 두고, 그 밖의 기호와 공백은 붙임표로 바꾼다. */
export function headingSlug(text: string): string {
  const slug = text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
  return slug === '' ? 'section' : slug
}

/** 같은 제목이 또 나오면 `-2`, `-3`을 붙인다. */
export function createSlugger(reserved: readonly string[] = RESERVED_IDS): (text: string) => string {
  const used = new Set<string>(reserved)
  return (text) => {
    const base = headingSlug(text)
    let id = base
    for (let n = 2; used.has(id); n++) id = `${base}-${n}`
    used.add(id)
    return id
  }
}

// ── 본문 나무(hast)를 다듬는 단계 ─────────────────────────────
// 타입 패키지를 따로 설치하지 않으려고 필요한 모양만 적는다.

type HastText = { type: 'text'; value: string }
type HastElement = {
  type: 'element'
  tagName: string
  properties: Record<string, unknown>
  children: HastNode[]
}
type HastOther = { type: 'raw' | 'comment' | 'doctype'; value?: string }
type HastNode = HastText | HastElement | HastOther
type HastParent = { children: HastNode[] }

const HEADING = /^h([1-6])$/

function textOf(node: HastNode): string {
  if (node.type === 'text') return node.value
  if (node.type === 'element') return node.children.map(textOf).join('')
  return ''
}

function tidyText(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

function applyRules(parent: HastParent, slug: (text: string) => string, toc: TocItem[]): void {
  for (let index = 0; index < parent.children.length; index++) {
    const node = parent.children[index]
    if (node.type !== 'element') continue

    if (node.tagName === 'img') {
      const alt = typeof node.properties.alt === 'string' ? node.properties.alt.trim() : ''
      parent.children.splice(index, 1, ...(alt === '' ? [] : [{ type: 'text', value: alt } satisfies HastText]))
      index--
      continue
    }

    if (node.tagName === 'a') {
      const href = safeHref(node.properties.href)
      if (href === null) {
        // 허용하지 않는 주소는 링크를 풀고 글자만 남긴다. 풀려 나온 자식은 같은 자리에서 다시 검사한다.
        parent.children.splice(index, 1, ...node.children)
        index--
        continue
      }
      node.properties.href = href
      if (isExternal(href)) {
        node.properties.rel = ['noopener', 'noreferrer']
        // 인쇄할 때 주소를 글자로 적는다. 한글 주소는 부호로 바뀌어 있어 읽을 수 있는 모양을 따로 둔다.
        const readable = readableHref(href)
        if (readable !== href) node.properties.dataPrintHref = readable
      }
    }

    // 문서 제목이 h1이므로 본문 제목은 h2부터다. h1은 h2로, h5와 h6은 h4로 맞춘다.
    const heading = HEADING.exec(node.tagName)
    if (heading) {
      const level = Math.min(4, Math.max(2, Number(heading[1])))
      node.tagName = `h${level}`
      applyRules(node, slug, toc)
      const text = tidyText(textOf(node))
      const id = slug(text)
      node.properties = { id }
      if (level === 2 || level === 3) toc.push({ id, text, level })
      continue
    }

    applyRules(node, slug, toc)
  }
}

function docRules(toc: TocItem[], reserved: readonly string[]) {
  return () => (tree: HastParent) => {
    applyRules(tree, createSlugger(reserved), toc)
  }
}

/** react-markdown이 넘겨주는 `node`는 요소 속성이 아니라서 뺀다. */
function domProps<T extends { node?: unknown }>(props: T): Omit<T, 'node'> {
  const rest = { ...props }
  delete rest.node
  return rest
}

const components: Components = {
  // 넓은 표는 표 안에서만 옆으로 민다. 키보드로도 밀 수 있게 초점을 받는다.
  table(props) {
    return (
      <div data-md="table" role="region" aria-label="표" tabIndex={0}>
        <table {...domProps(props)} />
      </div>
    )
  },
  pre(props) {
    return <pre tabIndex={0} {...domProps(props)} />
  },
}

export type MarkdownOptions = {
  /** 제목 id가 피해야 하는 값. 기본은 화면 틀이 쓰는 id. */
  reservedIds?: readonly string[]
}

/**
 * 마크다운 본문을 한 번 읽어 본문 요소와 목차를 함께 만든다.
 * 본문 제목의 id와 목차의 id가 같은 계산에서 나오므로 어긋나지 않는다.
 */
export function renderMarkdown(source: string, options: MarkdownOptions = {}): RenderedMarkdown {
  const toc: TocItem[] = []
  const markdownOptions: Options = {
    children: source,
    remarkPlugins: [remarkGfm],
    rehypePlugins: [docRules(toc, options.reservedIds ?? RESERVED_IDS)],
    remarkRehypeOptions: { footnoteLabel: '각주', footnoteBackLabel: '본문으로 돌아가기' },
    skipHtml: true,
    allowedElements: [...ALLOWED_ELEMENTS],
    unwrapDisallowed: true,
    // 다듬는 단계가 놓친 주소 속성이 있어도 같은 검사를 한 번 더 거친다.
    urlTransform: (url) => safeHref(url) ?? '',
    components,
  }
  // Markdown은 훅을 쓰지 않는 동기 함수라 직접 불러 요소를 받는다.
  // 그래야 같은 읽기에서 나온 목차를 본문과 함께 돌려줄 수 있다.
  const body = Markdown(markdownOptions)
  return { body, toc }
}

/** 본문의 h2와 h3만 뽑는다. */
export function extractToc(source: string, options: MarkdownOptions = {}): TocItem[] {
  return renderMarkdown(source, options).toc
}
