import assert from "node:assert/strict";
const port = Number(process.env.PORT || 5173);
assert(Number.isInteger(port) && port > 0 && port <= 65535);
const base = "http://127.0.0.1:" + port;
const home = await fetch(base);
assert.equal(home.status, 200);
assert.match(await home.text(), /여행 노트/);
const snapshot = await fetch(base + "/api/plan");
assert.equal(snapshot.status, 200);
const saved = await snapshot.json();
assert.equal(saved.plan.days.length, 6);
assert.ok(Array.isArray(saved.plan.steps) && Array.isArray(saved.files));
const hotel = await fetch(base + "/api/hotel", {
  method: "POST",
  headers: { "Content-Type": "application/json", "X-Travel": "1" },
  body: JSON.stringify({
    url: "https://www.google.com/maps/place/Hotel+du+Lac,+Hanoi/",
  }),
});
assert.equal(hotel.status, 200);
assert.equal((await hotel.json()).name, "Hotel du Lac");
const absent = await fetch(base + "/api/files?id=" + crypto.randomUUID());
assert.equal(absent.status, 404);
console.log("OK · 페이지, 일정 읽기, 호텔명 추출, 첨부 파일 조회");
