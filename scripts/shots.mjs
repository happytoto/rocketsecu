// 주요 주소를 PC(1440px)와 휴대폰(390px)으로 캡처해 shots/에 저장하고,
// 상태, 가로 넘침, 콘솔 오류를 표로 출력한다.
//
//   npm run shots                 운영 빌드를 새로 만들어 띄운 뒤 기본 주소를 찍는다
//   npm run shots -- /cert /talent  찍을 주소를 직접 고른다
//   npm run shots -- --dev /dev/ui  개발 서버로 찍는다(운영 빌드에서 404인 화면용)
//   SHOTS_BASE_URL=http://localhost:3000 npm run shots  이미 떠 있는 서버를 쓴다

import { spawn, spawnSync } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { VIEWPORTS, hasProblem, parseArgs, resultsTable, shotFileName } from './shots-lib.mjs'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const shotsDir = path.join(rootDir, 'shots')
const nextBin = path.join(rootDir, 'node_modules', 'next', 'dist', 'bin', 'next')
// 사용 통계를 외부로 보내지 않는다.
const nextEnv = { ...process.env, NEXT_TELEMETRY_DISABLED: '1' }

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

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function build() {
  const result = spawnSync(process.execPath, [nextBin, 'build'], {
    cwd: rootDir,
    env: nextEnv,
    encoding: 'utf8',
  })
  if (result.status !== 0) {
    process.stderr.write(`${result.stdout}\n${result.stderr}\n`)
    throw new Error('빌드에 실패해 캡처를 중단합니다.')
  }
}

/**
 * @param {boolean} dev
 * @returns {Promise<{ baseUrl: string, stop: () => void }>}
 */
async function startServer(dev) {
  if (!dev) build()
  const port = await freePort()
  // 개발 서버는 localhost가 아닌 주소에서 온 HMR 연결을 막는다.
  const baseUrl = `http://localhost:${port}`
  const child = spawn(process.execPath, [nextBin, dev ? 'dev' : 'start', '-p', String(port)], {
    cwd: rootDir,
    env: nextEnv,
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let log = ''
  child.stdout.on('data', (chunk) => (log += chunk))
  child.stderr.on('data', (chunk) => (log += chunk))
  let exited = false
  child.once('exit', () => (exited = true))

  const stop = () => {
    if (exited || child.pid === undefined) return
    try {
      process.kill(-child.pid, 'SIGTERM')
    } catch {
      // 이미 끝난 프로세스
    }
  }

  const deadline = Date.now() + 90_000
  while (Date.now() < deadline) {
    if (exited) break
    try {
      await fetch(baseUrl, { redirect: 'manual' })
      return { baseUrl, stop }
    } catch {
      await wait(400)
    }
  }
  stop()
  process.stderr.write(`${log}\n`)
  throw new Error('서버가 뜨지 않아 캡처를 중단합니다.')
}

/**
 * @param {import('@playwright/test').Browser} browser
 * @param {string} baseUrl
 * @param {string} route
 * @param {import('./shots-lib.mjs').ShotViewport} viewport
 * @returns {Promise<import('./shots-lib.mjs').ShotResult>}
 */
async function capture(browser, baseUrl, route, viewport) {
  const file = path.join(shotsDir, shotFileName(route, viewport.name))
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: viewport.mobile ? 2 : 1,
    isMobile: viewport.mobile,
    hasTouch: viewport.mobile,
  })
  const page = await context.newPage()
  /** @type {string[]} */
  const consoleErrors = []
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text())
  })
  page.on('pageerror', (error) => consoleErrors.push(error.message))

  /** @type {number | null} */
  let status = null
  let overflowPx = 0
  try {
    const response = await page.goto(new URL(route, baseUrl).href, { waitUntil: 'load' })
    status = response ? response.status() : null
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    await page.waitForLoadState('networkidle', { timeout: 5_000 }).catch(() => undefined)
    overflowPx = await page.evaluate(() => {
      const root = document.documentElement
      return Math.max(0, root.scrollWidth - root.clientWidth)
    })
    await page.screenshot({ path: file, fullPage: true })
  } catch (error) {
    consoleErrors.push(`캡처 실패: ${error instanceof Error ? error.message : String(error)}`)
  } finally {
    await context.close()
  }
  return { route, viewport: viewport.name, status, overflowPx, consoleErrors, file }
}

async function main() {
  const { dev, routes } = parseArgs(process.argv.slice(2))
  await mkdir(shotsDir, { recursive: true })

  const external = process.env.SHOTS_BASE_URL
  const server = external ? { baseUrl: external, stop: () => {} } : await startServer(dev)
  /** @type {import('./shots-lib.mjs').ShotResult[]} */
  const results = []
  try {
    const browser = await chromium.launch()
    try {
      for (const route of routes) {
        for (const viewport of VIEWPORTS) {
          results.push(await capture(browser, server.baseUrl, route, viewport))
        }
      }
    } finally {
      await browser.close()
    }
  } finally {
    server.stop()
  }

  console.log(resultsTable(results))
  const problems = results.filter(hasProblem)
  for (const result of problems) {
    for (const text of result.consoleErrors) {
      console.log(`\n[${result.route} ${result.viewport}] ${text}`)
    }
  }
  if (problems.length > 0) {
    console.log(`\n문제 있는 캡처 ${problems.length}건`)
    process.exitCode = 1
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
