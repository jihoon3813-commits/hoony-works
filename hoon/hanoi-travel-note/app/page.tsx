import { getChatGPTUser } from "./chatgpt-auth";
import { snapshot } from "./api/base";
import Diary from "./diary";
export const dynamic = "force-dynamic";
export default async function Home() {
  const account = await getChatGPTUser();
  const user =
    account?.userId ||
    (process.env.NODE_ENV === "development" ? "local-preview" : null);
  if (!user)
    return (
      <main className="wrap blank">
        <a
          className="primary"
          href="/signin-with-chatgpt?return_to=/"
          target="_top"
        >
          로그인하고 여행 노트 열기
        </a>
      </main>
    );
  return (
    <Diary initial={await snapshot(user)} cacheKey={"vn-notes-2027:" + user} />
  );
}
