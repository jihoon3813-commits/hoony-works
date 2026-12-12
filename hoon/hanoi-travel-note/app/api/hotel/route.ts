import { owner, json, denied } from "../base";
import { parseLink, allowedHost, metaFromHTML } from "../../links";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  if (!(await owner(req))) return denied();
  const v = (await req.json().catch(() => null)) as { url?: string };
  const first =
    typeof v?.url === "string" && v.url.length <= 8192
      ? parseLink(v.url)
      : null;
  if (!first) return json({ error: "주소를 확인해 주세요." }, 400);
  let current = new URL(first.url);
  const timeout = AbortSignal.timeout(6500);
  try {
    for (let n = 0; n < 5 && allowedHost(current); n++) {
      const found = parseLink(current.href);
      if (found?.google && found.name) return json(found);
      if (found?.name && !first.name) first.name = found.name;
      const res = await fetch(current, {
        redirect: "manual",
        signal: timeout,
        headers: {
          Accept: "text/html",
          "Accept-Language": "ko-KR,ko;q=0.9,en;q=0.7",
        },
      });
      const location = res.headers.get("location");
      if (res.status >= 300 && res.status < 400 && location) {
        current = new URL(location, current);
        await res.body?.cancel();
        continue;
      }
      if (
        !res.ok ||
        !res.body ||
        !res.headers.get("content-type")?.includes("html")
      )
        break;
      const stream = res.body.getReader();
      let html = "";
      const dec = new TextDecoder();
      while (html.length < 280000) {
        const { done, value } = await stream.read();
        if (done) break;
        html += dec.decode(value, { stream: true });
        if (html.includes("</head>") && html.length > 90000) break;
      }
      await stream.cancel();
      const linked = html.match(
        /<meta[^>]+(?:og:url)[^>]+content=["']([^"']+)["']/i,
      )?.[1];
      const info = metaFromHTML(html);
      const l = linked ? parseLink(linked.replace(/&amp;/g, "&")) : null;
      return json({
        ...first,
        name: l?.name || info.name || first.name,
        address: info.address || l?.address || first.address,
      });
    }
  } catch {}
  return json(first);
}
