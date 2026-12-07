import { expect, test } from '@playwright/test'

test('로켓 프레임 두 벌을 WebP로 내려준다', async ({ request }) => {
  for (const file of ['/rocket/pc/0001.webp', '/rocket/pc/0121.webp', '/rocket/mobile/0001.webp', '/rocket/mobile/0061.webp']) {
    const response = await request.get(file)
    expect(response.status(), file).toBe(200)
    expect(response.headers()['content-type'], file).toBe('image/webp')
  }
  expect((await request.get('/rocket/mobile/0062.webp')).status()).toBe(404)
})

test('로켓 견본 화면은 운영 빌드에서 404다', async ({ request }) => {
  expect((await request.get('/dev/rocket')).status()).toBe(404)
})
