import 'server-only'
import { z } from 'zod'
import { collections, type Collection, type ContentOf } from '@/content/schema'
import { seed } from '@/content/seed'

// 화면이 콘텐츠를 읽는 유일한 통로(SPEC 5절).
// 1단계는 저장소 안의 시드 JSON을 읽는다. 2단계에서 이 파일의 `readRaw`, `listIds`만
// 저장소(비공개 Blob) 읽기로 바꾸고, 함수 이름과 반환 형태는 그대로 둔다.
// 그래서 지금도 비동기다. 시드 전체를 싣고 있으므로 서버 쪽 코드에서만 부른다.

export type { Collection, ContentOf }

async function readRaw(collection: Collection, id: string): Promise<unknown | undefined> {
  const documents = seed[collection]
  return Object.hasOwn(documents, id) ? documents[id] : undefined
}

async function listIds(collection: Collection): Promise<string[]> {
  return Object.keys(seed[collection])
}

function parse<C extends Collection>(collection: C, id: string, raw: unknown): ContentOf<C> {
  const result = collections[collection].safeParse(raw)
  if (!result.success) {
    throw new Error(`콘텐츠 ${collection}/${id}가 스키마에 맞지 않습니다.\n${z.prettifyError(result.error)}`)
  }
  const document = result.data as ContentOf<C>
  if (document.id !== id) {
    throw new Error(`콘텐츠 ${collection}/${id}의 id가 "${document.id}"로 적혀 있습니다.`)
  }
  return document
}

function byOrderThenId(a: { id: string; order?: number }, b: { id: string; order?: number }): number {
  const left = a.order ?? Number.MAX_SAFE_INTEGER
  const right = b.order ?? Number.MAX_SAFE_INTEGER
  return left - right || a.id.localeCompare(b.id)
}

/**
 * 문서 하나를 읽는다. 없으면 null(화면은 `notFound()`로 넘긴다).
 * 있는데 스키마에 맞지 않으면 던진다. 깨진 콘텐츠로 화면을 그리지 않는다.
 */
export async function getContent<C extends Collection>(collection: C, id: string): Promise<ContentOf<C> | null> {
  const raw = await readRaw(collection, id)
  return raw === undefined ? null : parse(collection, id, raw)
}

/**
 * 컬렉션의 문서를 모두 읽는다. `order`가 있으면 그 순서, 없으면 id 순서.
 */
export async function listContent<C extends Collection>(collection: C): Promise<ContentOf<C>[]> {
  const ids = await listIds(collection)
  const documents = await Promise.all(
    ids.map(async (id) => parse(collection, id, await readRaw(collection, id))),
  )
  return documents.sort(byOrderThenId)
}
