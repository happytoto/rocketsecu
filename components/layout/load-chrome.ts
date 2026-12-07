import { getContent, listContent } from '@/lib/content'
import { buildChromeModel } from './chrome'
import type { ChromeModel } from './chrome'

/** 공통 틀의 값을 콘텐츠에서 읽는다. lib/content가 서버 전용이라 서버에서만 부른다. */
export async function loadChrome(): Promise<{ chrome: ChromeModel; brand: { name: string; description: string } }> {
  const [site, services] = await Promise.all([getContent('site', 'main'), listContent('services')])
  if (!site) throw new Error('콘텐츠 site/main이 없습니다.')
  return {
    chrome: buildChromeModel(site, services),
    brand: { name: site.brand.name, description: site.brand.description },
  }
}
