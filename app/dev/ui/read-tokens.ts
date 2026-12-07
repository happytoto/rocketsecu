import { readFileSync } from 'node:fs'
import path from 'node:path'

export type Token = { name: string; value: string }

/** CSS에서 `--이름: 값;` 선언을 순서대로 읽는다. 같은 이름이 또 나오면(미디어 쿼리) 첫 값만 남긴다. */
export function parseTokens(css: string): Token[] {
  const tokens = new Map<string, string>()
  for (const match of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)) {
    if (!tokens.has(match[1])) tokens.set(match[1], match[2].trim().replace(/\s+/g, ' '))
  }
  return [...tokens].map(([name, value]) => ({ name, value }))
}

/** app/tokens.css의 토큰. 서버에서만 쓴다. */
export function readTokens(rootDir: string = process.cwd()): Token[] {
  return parseTokens(readFileSync(path.join(rootDir, 'app', 'tokens.css'), 'utf8'))
}
