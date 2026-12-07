import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { getLaunchCopy } from "@/lib/cms";

export const runtime = "nodejs";

// Only compositions named here are served; the name never reaches the filesystem unchecked.
const COMPOSITIONS = new Set(["launch"]);

/**
 * The composition as a web document. Three things are added to the file the CLI renders:
 *   <base>               so its relative asset paths resolve under /hf/<name>/
 *   window.__hfVariables the same global `hyperframes render --variables` sets, before any script
 *   the runtime          first in <head>, as the CLI's compiler places it
 * The text comes from the CMS by slug, never from the query string itself.
 */
export async function GET(request: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  if (!COMPOSITIONS.has(name)) return new Response("unknown composition", { status: 404 });

  const slug = new URL(request.url).searchParams.get("slug") ?? "home";
  const copy = await getLaunchCopy(slug);
  if (!copy) return new Response("unknown slug", { status: 404 });

  const html = await readFile(join(process.cwd(), "public/hf", name, "index.html"), "utf8");
  // "<" escaped so a CMS string holding "</script>" cannot close the tag.
  const json = JSON.stringify(copy).replace(/</g, "\\u003c");
  const inject =
    `<base href="/hf/${name}/">` +
    `<script>window.__hfVariables=${json};</script>` +
    `<script src="/hf/hyperframe.runtime.iife.js"></script>`;

  return new Response(html.replace(/<head>/i, `<head>${inject}`), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=60, stale-while-revalidate=600",
      // The composition has inline <script>/<style>; this policy is the frame's own and does not
      // loosen the site's pages. Nothing but this site may frame it.
      "Content-Security-Policy":
        "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; " +
        "img-src 'self' data: blob:; font-src 'self'; media-src 'self' blob:; connect-src 'self'; " +
        "object-src 'none'; frame-ancestors 'self'",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
