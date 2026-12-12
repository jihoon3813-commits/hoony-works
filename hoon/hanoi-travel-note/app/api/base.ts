import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../chatgpt-auth";
import { initial, type Attachment } from "../model";
export async function owner(req: Request) {
  if (req.method !== "GET" && req.headers.get("x-travel") !== "1") return null;
  const id = (await getChatGPTUser())?.userId;
  if (id) return id;
  return process.env.NODE_ENV === "development" ? "local-preview" : null;
}
export const json = (obj: unknown, status = 200) =>
  Response.json(obj, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
export const denied = () =>
  json({ error: "로그인 상태를 확인해 주세요." }, 401);
export const db = () => env.DB!;
export async function readPlan(id: string) {
  const row = await db()
    .prepare("SELECT revision,plan FROM trips WHERE owner=?")
    .bind(id)
    .first<{ plan: string; revision: number }>();
  return row
    ? {
        plan: JSON.parse(row.plan) as ReturnType<typeof initial>,
        revision: row.revision,
      }
    : { plan: initial(), revision: 0 };
}
export async function snapshot(id: string) {
  const [data, rows] = await Promise.all([
    readPlan(id),
    db()
      .prepare(
        "SELECT id,event,name,type,size,created FROM uploads WHERE owner=? ORDER BY created",
      )
      .bind(id)
      .all<Attachment>(),
  ]);
  return { ...data, files: rows.results };
}
