import assert from "node:assert/strict";
import { build } from "esbuild";
const { outputFiles } = await build({
  stdin: {
    contents: "export * from './app/model'; export * from './app/links';",
    resolveDir: process.cwd(),
    loader: "ts",
  },
  bundle: true,
  platform: "node",
  format: "esm",
  write: false,
});
const { initial, planSchema, fmt, parseLink, allowedHost, metaFromHTML } =
  await import(
    "data:text/javascript;base64," +
      Buffer.from(outputFiles[0].contents).toString("base64")
  );
const plan = initial();
assert.equal(planSchema.parse(plan).steps.length, 34);
assert.equal(plan.packing.length, 20);
assert.deepEqual(
  plan.days.map((_, i) => plan.steps.filter((s) => s.day === i).length),
  [8, 4, 5, 8, 7, 2],
);
assert.equal(fmt(plan.start, 5).iso, "2027-01-12");
const tests = [
  ["https://maps.app.goo.gl/Ww2345?g_st=com.google.maps.preview.copy", ""],
  [
    "https://www.google.com/maps/place/Sofitel+Legend+Metropole+Hanoi,+Hanoi,+Vietnam/",
    "Sofitel Legend Metropole Hanoi",
  ],
  [
    "https://www.google.co.kr/search?q=하노이+롯데호텔&hl=ko",
    "하노이 롯데호텔",
  ],
  [
    "https://maps.google.com/?q=Hotel+de+l%27Opera+Hanoi",
    "Hotel de l'Opera Hanoi",
  ],
  [
    "https://www.google.com/maps/search/?api=1&query=Hotel+du+Lac",
    "Hotel du Lac",
  ],
  [
    "https://www.google.com/url?q=https%3A%2F%2Fwww.booking.com%2Fhotel%2Fvn%2Fhanoi-tirant.ko.html",
    "Hanoi Tirant",
  ],
  [
    "https://www.agoda.com/ko-kr/lotte-hotel-hanoi/hotel/hanoi-vn.html",
    "Lotte Hotel Hanoi",
  ],
  ["https://www.google.com/maps?q=21.1,105.2", ""],
  [
    "https://www.google.com/maps/place/Hanoi+Hotel/@21.123,105.1234/data=!3d21.1111!4d105.2222",
    "Hanoi Hotel",
  ],
  ["소피텔 하노이\nhttps://maps.app.goo.gl/123456", "소피텔 하노이"],
  ["https://www.google.com/travel/hotels/entity/ChIJr-9", ""],
  ["javascript:alert(1)", undefined],
];
for (let [t, n] of tests) assert.equal(parseLink(t)?.name, n);
assert.equal(allowedHost(new URL("https://google.com.example.org")), false);
assert.deepEqual(
  metaFromHTML(
    '<script type="application/ld+json">{"@type":"Hotel","name":"Hotel One","address":{"addressLocality":"Hanoi"}}</script>',
  ),
  { name: "Hotel One", address: "Hanoi" },
);
console.log("18 assertions passed");
