// 첫 화면과 서비스 화면을 처음 열 때 받는 전송량과 요청 수를 잰다.
//
//   node scripts/measure-transfer.mjs                  운영 빌드를 새로 만들어 띄운 뒤 잰다
//   node scripts/measure-transfer.mjs / /cert          잴 주소를 직접 고른다
//   MEASURE_BASE_URL=http://localhost:3000 node scripts/measure-transfer.mjs   이미 떠 있는 서버를 쓴다
//
// 재는 법
//   - 화면마다 캐시가 빈 새 브라우저 컨텍스트로 연다. 스크롤하지 않고 요청이 1.5초 동안 없을 때까지 기다린다.
//   - 전송량은 압축된 채 네트워크로 받은 바이트(헤더 포함)다. 크롬 개발자 도구의 "전송됨"과 같은 값이다.
//   - `next start`는 gzip으로 보낸다. 호스팅이 brotli로 보내면 문서·JS·CSS는 이보다 조금 작다.
//   - 로켓 프레임(/rocket/...)은 그림과 따로 센다. 첫 프레임이 뜬 뒤 나머지를 뒤에서 이어 받기 때문이다.
//   - 끝까지 스크롤한 뒤 더 받은 것도 따로 적는다.
//
// 결과는 마크다운 표로 출력한다(ralph/NOTES.md의 검수 절에 옮겨 적는다).

import { spawn, spawnSync } from 'node:child_process'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const nextBin = path.join(rootDir, 'node_modules', 'next', 'dist', 'bin', 'next')
const nextEnv = { ...process.env, NEXT_TELEMETRY_DISABLED: '1' }

const DEFAULT_ROUTES = ['/', '/cert', '/response', '/check', '/talent', '/docs', '/docs/ransomware', '/terms']
const PROFILES = [
  { name: 'PC 1440', context: { viewport: { width: 1440, height: 900 } } },
  { name: '휴대폰 390', context: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
]
const KINDS = ['문서', 'JS', 'CSS', '글꼴', '그림', '로켓 프레임', '그 밖']
const IDLE_MS = 1500

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer()
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      const port = typeof address === 'object' && address ? address.port : 0
      server.close(() => resolve(port))
    })
  })
}

/** @returns {Promise<{ baseUrl: string, stop: () => void }>} */
async function startServer() {
  const given = process.env.MEASURE_BASE_URL
  if (given) return { baseUrl: given.replace(/\/$/, ''), stop: () => {} }
  const built = spawnSync(process.execPath, [nextBin, 'build'], { cwd: rootDir, env: nextEnv, encoding: 'utf8' })
  if (built.status !== 0) {
    process.stderr.write(`${built.stdout}\n${built.stderr}\n`)
    throw new Error('빌드에 실패해 측정을 중단합니다.')
  }
  const port = await freePort()
  const baseUrl = `http://127.0.0.1:${port}`
  const child = spawn(process.execPath, [nextBin, 'start', '-p', String(port)], { cwd: rootDir, env: nextEnv, stdio: 'ignore' })
  for (let i = 0; i < 120; i += 1) {
    try {
      const response = await fetch(baseUrl)
      if (response.status < 500) return { baseUrl, stop: () => child.kill() }
    } catch {
      // 아직 뜨는 중
    }
    await wait(250)
  }
  child.kill()
  throw new Error('서버가 뜨지 않아 측정을 중단합니다.')
}

/** 요청을 종류로 나눈다. @param {string} url @param {string} type */
export function kindOf(url, type) {
  const { pathname } = new URL(url)
  if (/^\/rocket\/(?:pc|mobile)\/\d+\.webp$/.test(pathname)) return '로켓 프레임'
  if (type === 'Document') return '문서'
  if (type === 'Script') return 'JS'
  if (type === 'Stylesheet') return 'CSS'
  if (type === 'Font') return '글꼴'
  if (type === 'Image') return '그림'
  return '그 밖'
}

const emptyTotals = () => Object.fromEntries(KINDS.map((kind) => [kind, { bytes: 0, count: 0 }]))

/**
 * @param {import('@playwright/test').Browser} browser
 * @param {string} baseUrl @param {string} route @param {(typeof PROFILES)[number]} profile
 */
async function measure(browser, baseUrl, route, profile) {
  const context = await browser.newContext(profile.context)
  const page = await context.newPage()
  const client = await context.newCDPSession(page)
  await client.send('Network.enable')
  await client.send('Network.setCacheDisabled', { cacheDisabled: true })

  /** @type {Map<string, { url: string, type: string, start: number }>} */
  const open = new Map()
  /** @type {{ url: string, kind: string, bytes: number, at: number }[]} */
  const done = []
  let began = 0
  let lastActivity = Date.now()
  client.on('Network.requestWillBeSent', (event) => {
    if (!event.request.url.startsWith('http')) return
    if (began === 0) began = event.timestamp
    open.set(event.requestId, { url: event.request.url, type: event.type ?? 'Other', start: event.timestamp })
    lastActivity = Date.now()
  })
  client.on('Network.loadingFinished', (event) => {
    const request = open.get(event.requestId)
    if (!request) return
    open.delete(event.requestId)
    done.push({ url: request.url, kind: kindOf(request.url, request.type), bytes: event.encodedDataLength, at: event.timestamp - began })
    lastActivity = Date.now()
  })
  client.on('Network.loadingFailed', (event) => {
    open.delete(event.requestId)
    lastActivity = Date.now()
  })
  let loadAt = 0
  client.on('Page.loadEventFired', (event) => {
    loadAt = event.timestamp - began
  })
  await client.send('Page.enable')

  const idle = async () => {
    for (;;) {
      await wait(100)
      if (open.size === 0 && Date.now() - lastActivity >= IDLE_MS) return
    }
  }

  const response = await page.goto(baseUrl + route, { waitUntil: 'load' })
  await idle()
  const first = done.slice()

  // 끝까지 내려가며 더 받는 것이 있는지 본다.
  await page.evaluate(async () => {
    const step = Math.round(window.innerHeight * 0.8)
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y)
      await new Promise((resolve) => setTimeout(resolve, 60))
    }
    window.scrollTo(0, document.documentElement.scrollHeight)
  })
  await idle()
  const later = done.slice(first.length)
  await context.close()

  const totals = emptyTotals()
  for (const item of first) {
    totals[item.kind].bytes += item.bytes
    totals[item.kind].count += 1
  }
  const frames = first.filter((item) => item.kind === '로켓 프레임')
  return {
    route,
    profile: profile.name,
    status: response?.status() ?? 0,
    totals,
    bytes: first.reduce((sum, item) => sum + item.bytes, 0),
    count: first.length,
    loadAt,
    frames: {
      count: frames.length,
      beforeLoad: frames.filter((item) => item.at <= loadAt).length,
      firstAt: frames.length ? Math.min(...frames.map((item) => item.at)) : 0,
      lastAt: frames.length ? Math.max(...frames.map((item) => item.at)) : 0,
    },
    later: { count: later.length, bytes: later.reduce((sum, item) => sum + item.bytes, 0), urls: later.map((item) => new URL(item.url).pathname) },
  }
}

const kb = (bytes) => (bytes === 0 ? '0' : (bytes / 1024).toFixed(1))

/** @param {Awaited<ReturnType<typeof measure>>[]} results */
export function toMarkdown(results) {
  const lines = [
    `| 화면 | 기기 | ${KINDS.join(' | ')} | 합계 KB | 프레임 빼고 KB | 요청 수 | 내린 뒤 더 받은 것 |`,
    `|---|---|${KINDS.map(() => '---:').join('|')}|---:|---:|---:|---|`,
  ]
  for (const result of results) {
    const cells = KINDS.map((kind) => {
      const { bytes, count } = result.totals[kind]
      return count === 0 ? '0' : `${kb(bytes)} (${count})`
    })
    const withoutFrames = result.bytes - result.totals['로켓 프레임'].bytes
    const later = result.later.count === 0 ? '없음' : `${result.later.count}건 ${kb(result.later.bytes)}KB`
    lines.push(
      `| ${result.route} | ${result.profile} | ${cells.join(' | ')} | ${kb(result.bytes)} | ${kb(withoutFrames)} | ${result.count} | ${later} |`,
    )
  }
  return lines.join('\n')
}

async function main() {
  const routes = process.argv.slice(2).filter((arg) => arg.startsWith('/'))
  const server = await startServer()
  const browser = await chromium.launch()
  /** @type {Awaited<ReturnType<typeof measure>>[]} */
  const results = []
  try {
    for (const route of routes.length ? routes : DEFAULT_ROUTES) {
      for (const profile of PROFILES) results.push(await measure(browser, server.baseUrl, route, profile))
    }
  } finally {
    await browser.close()
    server.stop()
  }

  console.log('단위: KB(괄호 안은 요청 수). 스크롤하지 않고 처음 열었을 때 받은 것.\n')
  console.log(toMarkdown(results))
  console.log('\n로켓 프레임을 받는 때(탐색 시작부터, 초)\n')
  console.log('| 화면 | 기기 | 받은 프레임 | load 전에 끝난 프레임 | load | 첫 프레임 | 마지막 프레임 |')
  console.log('|---|---|---:|---:|---:|---:|---:|')
  for (const result of results.filter((item) => item.frames.count > 0)) {
    const { frames } = result
    console.log(
      `| ${result.route} | ${result.profile} | ${frames.count} | ${frames.beforeLoad} | ${result.loadAt.toFixed(2)} | ${frames.firstAt.toFixed(2)} | ${frames.lastAt.toFixed(2)} |`,
    )
  }
  const bad = results.filter((item) => item.status !== 200)
  if (bad.length) {
    console.error(`\n200이 아닌 화면: ${bad.map((item) => `${item.route} ${item.status}`).join(', ')}`)
    process.exitCode = 1
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main()
