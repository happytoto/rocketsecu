import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import HomePage from '@/app/page'

describe('첫 화면', () => {
  const html = renderToStaticMarkup(<HomePage />)

  it('제목이 하나다', () => {
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1)
    expect(html).toMatch(/<h1[^>]*>로켓시큐<\/h1>/)
  })

  it('서비스 넷을 적는다', () => {
    for (const name of ['보안인증컨설팅', '해킹대응', '취약점점검', '기술인력']) {
      expect(html).toContain(name)
    }
  })
})
