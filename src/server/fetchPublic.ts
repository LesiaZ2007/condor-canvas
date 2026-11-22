import { isPublicUrl } from "./meta";

const UA = "Mozilla/5.0 (compatible; CondorCanvas/1.0; +link preview)";

export class FetchError extends Error {
  constructor(public status: number, msg: string) { super(msg); }
}

/**
 * Fetches a public URL, re-checking every redirect hop so a redirect can't reach a private address.
 * Reads at most `maxBytes`; gives up after `timeoutMs`.
 */
export async function fetchPublic(url: string, opts: { accept: string; maxBytes: number; timeoutMs?: number }): Promise<{ res: Response; body: Uint8Array; finalUrl: string }> {
  let current = url;
  const signal = AbortSignal.timeout(opts.timeoutMs ?? 7000);
  for (let hop = 0; hop < 5; hop++) {
    if (!isPublicUrl(current)) throw new FetchError(400, "That address isn't a public web page.");
    const res = await fetch(current, { redirect: "manual", signal, headers: { "user-agent": UA, accept: opts.accept, "accept-language": "en" } });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      current = new URL(res.headers.get("location")!, current).href;
      continue;
    }
    if (!res.ok) throw new FetchError(502, `The site answered ${res.status}.`);
    const reader = res.body?.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    if (reader) {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > opts.maxBytes) { await reader.cancel(); break; }
        chunks.push(value);
      }
    }
    const body = new Uint8Array(Math.min(size, opts.maxBytes));
    let o = 0;
    for (const c of chunks) { body.set(c.subarray(0, body.length - o), o); o += c.byteLength; if (o >= body.length) break; }
    return { res, body, finalUrl: current };
  }
  throw new FetchError(502, "Too many redirects.");
}

export const decodeHtml = (body: Uint8Array, res: Response) => {
  const cs = /charset=([\w-]+)/i.exec(res.headers.get("content-type") ?? "")?.[1] ?? "utf-8";
  try { return new TextDecoder(cs).decode(body); } catch { return new TextDecoder().decode(body); }
};

export function errorJson(e: unknown) {
  const status = e instanceof FetchError ? e.status : 502;
  const message = e instanceof Error && e.name !== "TimeoutError" ? e.message : "The site took too long to answer.";
  return Response.json({ error: message }, { status });
}
