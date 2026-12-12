import { owner, json, denied, db, snapshot } from "../base";
import { planSchema } from "../../model";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const id = await owner(req);
  if (!id) return denied();
  return json(await snapshot(id));
}
export async function PUT(req: Request) {
  const id = await owner(req);
  if (!id) return denied();
  const data = (await req.json().catch(() => null)) as {
    revision: number;
    plan: unknown;
  };
  const result = planSchema.safeParse(data?.plan);
  if (
    !result.success ||
    !Number.isSafeInteger(data.revision) ||
    data.revision < 0
  )
    return json({ error: "입력한 날짜와 항목을 확인해 주세요." }, 400);
  const plan = JSON.stringify(result.data);
  if (new TextEncoder().encode(plan).length > 1450000)
    return json(
      { error: "메모가 너무 깁니다. 일부를 파일로 첨부해 주세요." },
      413,
    );
  const response =
    data.revision === 0
      ? await db()
          .prepare(
            "INSERT OR IGNORE INTO trips (owner,revision,plan) VALUES (?,1,?)",
          )
          .bind(id, plan)
          .run()
      : await db()
          .prepare(
            "UPDATE trips SET plan=?,revision=revision+1 WHERE owner=? AND revision=?",
          )
          .bind(plan, id, data.revision)
          .run();
  if (!response.meta.changes) return json(await snapshot(id), 409);
  return json({ revision: data.revision + 1 });
}
