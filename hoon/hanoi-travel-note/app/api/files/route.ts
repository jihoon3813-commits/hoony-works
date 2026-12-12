import { env } from "cloudflare:workers";
import { owner, json, denied, db, readPlan } from "../base";
import { isPic, type Attachment } from "../../model";
export const dynamic = "force-dynamic";
const max = 20 * 1024 * 1024;
const bucket = () => env.BUCKET!;
const key = (id: string) => "trip/" + id;
async function locate(req: Request, user: string) {
  const id = new URL(req.url).searchParams.get("id") || "";
  return await db()
    .prepare(
      "SELECT id,name,type,event,size,created FROM uploads WHERE owner=? AND id=?",
    )
    .bind(user, id)
    .first<Attachment>();
}
export async function POST(req: Request) {
  const user = await owner(req);
  if (!user) return denied();
  const url = new URL(req.url);
  const event = url.searchParams.get("event") || "";
  const plan = (await readPlan(user)).plan;
  if (!plan.steps.some((s) => s.id === event && !s.hidden))
    return json({ error: "일정을 먼저 저장해 주세요." }, 404);
  if (Number(req.headers.get("content-length")) > max)
    return json({ error: "파일당 20MB까지 첨부할 수 있어요." }, 413);
  const bytes = await req.arrayBuffer();
  if (!bytes.byteLength || bytes.byteLength > max)
    return json({ error: "빈 파일이거나 20MB를 넘었어요." }, 413);
  const name = (url.searchParams.get("name") || "file")
    .replace(/[\x00-\x1f/\\]/g, "_")
    .slice(0, 240);
  const type = (req.headers.get("content-type") || "application/octet-stream")
    .split(";")[0]
    .toLowerCase()
    .slice(0, 100);
  const id = crypto.randomUUID(),
    size = bytes.byteLength,
    created = Date.now();
  await bucket().put(key(id), bytes);
  try {
    await db()
      .prepare(
        "INSERT INTO uploads(id,owner,event,name,type,size,created) VALUES(?,?,?,?,?,?,?)",
      )
      .bind(id, user, event, name, type, size, created)
      .run();
  } catch (e) {
    await bucket().delete(key(id));
    throw e;
  }
  return json({ id, name, event, type, size, created });
}
export async function GET(req: Request) {
  const user = await owner(req);
  if (!user) return denied();
  const item = await locate(req, user);
  if (!item) return json({}, 404);
  const data = await bucket().get(key(item.id));
  if (!data) return json({}, 404);
  const show = isPic(item) && !new URL(req.url).searchParams.has("download");
  return new Response(data.body as unknown as ReadableStream, {
    headers: {
      "Content-Type": show ? item.type : "application/octet-stream",
      "Content-Length": String(item.size),
      "Content-Disposition":
        (show ? "inline" : "attachment") +
        "; filename*=UTF-8''" +
        encodeURIComponent(item.name).replace(/'/g, "%27"),
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": "private, no-store",
    },
  });
}
export async function DELETE(req: Request) {
  const user = await owner(req);
  if (!user) return denied();
  const item = await locate(req, user);
  if (!item) return json({}, 404);
  await bucket().delete(key(item.id));
  await db()
    .prepare("DELETE FROM uploads WHERE owner=? AND id=?")
    .bind(user, item.id)
    .run();
  return json({ ok: true });
}
