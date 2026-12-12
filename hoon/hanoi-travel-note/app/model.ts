import { z } from "zod";

export const types = [
  "plane",
  "bed",
  "food",
  "walk",
  "wellness",
  "car",
  "boat",
  "golf",
  "shop",
  "coffee",
  "bag",
] as const;
export const labels = [
  "항공",
  "숙소",
  "식사",
  "관광",
  "휴식",
  "이동",
  "크루즈",
  "골프",
  "쇼핑",
  "카페",
  "준비",
];
export const teams = ["함께", "골프팀", "호캉스팀"] as const;
export const statuses = ["예정", "완료", "안 함"] as const;
const ident = z.string().regex(/^[A-Za-z0-9_-]{1,80}$/);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const url = z
  .string()
  .max(8192)
  .refine((v) => !v || validURL(v));
const overnight = z.object({
  name: z.string().min(1).max(220),
  url,
  address: z.string().max(400),
  note: z.string().max(1500),
  image: z.enum(["ic0", "ship1", "sm0", ""]),
});
const step = z.object({
  id: ident,
  day: z.number().int().min(0).max(5),
  start: time,
  end: z.union([time, z.literal("")]),
  title: z.string().trim().min(1).max(180),
  info: z.string().max(2400),
  place: z.string().max(400),
  kind: z.enum(types),
  status: z.enum(statuses),
  team: z.enum(teams),
  memo: z.string().max(6000),
  stay: z.number().int().min(-1).max(5),
  hidden: z.boolean(),
  vague: z.boolean(),
});
export const planSchema = z
  .object({
    title: z.string().trim().min(1).max(64),
    start: z.string().date(),
    days: z.array(z.string().trim().min(1).max(100)).length(6),
    stays: z.array(overnight.nullable()).length(6),
    steps: z.array(step).max(600),
    packing: z
      .array(
        z.object({
          id: ident,
          title: z.string().trim().min(1).max(160),
          checked: z.boolean(),
          group: z.string().max(32),
        }),
      )
      .max(400),
  })
  .refine((x) => new Set(x.steps.map((e) => e.id)).size === x.steps.length);
export type Step = z.infer<typeof step>;
export type Stay = z.infer<typeof overnight>;
export type Plan = z.infer<typeof planSchema>;
export type Attachment = {
  id: string;
  name: string;
  event: string;
  type: string;
  size: number;
  created: number;
};
export type Snapshot = { plan: Plan; revision: number; files: Attachment[] };
export function validURL(v: string) {
  try {
    const u = new URL(v);
    return (
      /^https?:$/.test(u.protocol) && !u.username && !u.password && !!u.hostname
    );
  } catch {
    return false;
  }
}
export function mapURL(place: string) {
  return (
    "https://www.google.com/maps/search/?api=1&query=" +
    encodeURIComponent(place)
  );
}
export function searchURL(place: string) {
  return "https://www.google.com/search?q=" + encodeURIComponent(place);
}
export function fmt(start: string, day: number) {
  const d = new Date(start + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + day);
  const m = d.getUTCMonth() + 1,
    n = d.getUTCDate(),
    w = "일월화수목금토"[d.getUTCDay()];
  return {
    m,
    n,
    w,
    year: d.getUTCFullYear(),
    full: m + "월 " + n + "일 (" + w + ")",
    short: m + "." + n,
    iso: d.toISOString().slice(0, 10),
  };
}
export const fileSrc = (a: Attachment, download = false) =>
  "/api/files?id=" + encodeURIComponent(a.id) + (download ? "&download=1" : "");
export const isPic = (a: Attachment) =>
  /^image\/(jpeg|webp|gif|png|avif)$/i.test(a.type);
export const fileSize = (n: number) =>
  n >= 1048576
    ? (n / 1048576).toFixed(1) + " MB"
    : Math.max(1, Math.round(n / 1024)) + " KB";
export function stayFor(plan: Plan, e: Step) {
  return plan.stays[e.stay] || null;
}
export function dest(plan: Plan, e: Step) {
  const h = stayFor(plan, e);
  return h ? [h.name, h.address].filter(Boolean).join(" ") : e.place;
}
export function mapFor(plan: Plan, e: Step) {
  const h = stayFor(plan, e);
  return h ? stayLink(h) : mapURL(e.place);
}
export function stayLink(h: Stay) {
  if (h.url && validURL(h.url)) {
    const u = new URL(h.url);
    if (
      u.hostname === "maps.app.goo.gl" ||
      u.hostname === "maps.google.com" ||
      (u.hostname.endsWith(".google.com") && u.pathname.startsWith("/maps"))
    )
      return h.url;
  }
  return mapURL([h.name, h.address].filter(Boolean).join(" "));
}
export function freshStep(day: number): Step {
  return {
    id: crypto.randomUUID(),
    day,
    start: "12:00",
    end: "",
    title: "",
    kind: "walk",
    info: "",
    place: "",
    team: "함께",
    status: "예정",
    memo: "",
    stay: -1,
    hidden: false,
    vague: false,
  };
}
export const sortSteps = (a: Step, b: Step) =>
  a.day - b.day || a.start.localeCompare(b.start);
export function initial(): Plan {
  const s: Step[] = [];
  function add(
    day: number,
    range: string,
    kind: Step["kind"],
    title: string,
    place: string,
    info: string,
    stay = -1,
    team: Step["team"] = "함께",
    vague = false,
  ) {
    const [start, end = ""] = range.split("-");
    s.push({
      id: "step" + (s.length + 1),
      day: day - 1,
      start,
      end,
      title,
      place,
      info,
      kind,
      status: "예정",
      team,
      stay,
      memo: "",
      hidden: false,
      vague,
    });
  }
  add(
    1,
    "06:20-09:40",
    "plane",
    "인천 출발 · 하노이 도착",
    "Noi Bai International Airport Terminal 2",
    "9G 411  ·  인천 T1 → 하노이 T2\n입국 후 픽업 차량 확인, 유심·eSIM 개통과 환전. 출발과 도착 모두 현지 시각입니다.",
  );
  add(
    1,
    "11:00",
    "bed",
    "호텔 도착 · 짐 보관",
    "",
    "얼리 체크인이 어려우면 짐을 맡기고 로얄시티로 출발해요. 이동은 약 30분을 잡아두세요.",
    0,
  );
  add(
    1,
    "12:00-13:00",
    "food",
    "로얄시티에서 점심",
    "Vincom Mega Mall Royal City, Hanoi",
    "지영 님 합류 · 지하 2층 식당가에서 베트남 음식",
  );
  add(
    1,
    "13:00-14:00",
    "shop",
    "로얄시티 쇼핑",
    "Vincom Mega Mall Royal City, Hanoi",
    "마트, 아이스링크, 카페 중 가고 싶은 곳 두세 군데를 골라요.",
  );
  add(
    1,
    "14:00-15:30",
    "wellness",
    "베트남식 샴푸 마사지",
    "Gội đầu dưỡng sinh Royal City Hanoi",
    "근처에서 60~90분 체험. 일찍 체크인하려면 쇼핑과 순서를 바꿔요.",
  );
  add(
    1,
    "15:30-16:30",
    "bed",
    "체크인 · 객실 휴식",
    "",
    "프런트에서 맡긴 짐을 찾아 객실로 이동해요.",
    0,
  );
  add(
    1,
    "16:30-17:30",
    "coffee",
    "더 하이브 라운지 망고 빙수",
    "The Hive Lounge InterContinental Hanoi Landmark72",
    "망고 빙수 판매 여부 확인 · +84 24 3698 8888",
  );
  add(
    1,
    "18:30-21:00",
    "food",
    "미딩 거리 저녁 식사",
    "Mỹ Đình, Hà Nội",
    "윤창 님 합류 · 식당 예약 확인 후 내일 픽업에 맞춰 일찍 쉬어요.",
  );
  add(
    2,
    "07:00-08:30",
    "bed",
    "조식 · 체크아웃과 크루즈 픽업",
    "",
    "큰 캐리어는 이름표를 달아 윤창 님께 맡기거나 컨시어지에 보관해요. 다음 숙소 인계 방법을 확인하세요.",
    0,
  );
  add(
    2,
    "08:30-11:30",
    "car",
    "하롱베이 선착장 이동",
    "Hạ Long Bay",
    "크루즈 전용 차량 · 약 2시간 30분~3시간, 휴게소 1회. 정확한 선착장과 픽업 시간은 예약처에서 확인해요.",
  );
  add(
    2,
    "12:00",
    "boat",
    "크루즈 승선",
    "",
    "방한복과 멀미약, 보조배터리를 챙겨요. 안개에 따라 일정이 바뀔 수 있어요.",
    1,
  );
  add(
    2,
    "13:00",
    "boat",
    "선상 식사와 액티비티",
    "",
    "선사 일정에 따라 동굴 탐험, 카약이나 뱀부보트, 쿠킹 클래스와 저녁 식사. 갑판에서는 겉옷을 입어요.",
    1,
    "함께",
    true,
  );
  add(
    3,
    "10:30-11:30",
    "boat",
    "크루즈 하선",
    "",
    "조식 후 객실에 여권, 충전기, 개인 짐을 두고 내리지 않았는지 확인해요.",
    1,
  );
  add(
    3,
    "12:00-15:00",
    "walk",
    "썬월드 하롱",
    "Sun World Ha Long Complex",
    "퀸 케이블카 · 썬힐 · 루지\n겨울철 운영 시간과 온라인 티켓을 확인해요. 문의 0989 200 699",
  );
  add(
    3,
    "15:30-18:30",
    "car",
    "하노이로 복귀",
    "Hà Nội",
    "토요일 오후 시내로 들어갈 때 정체를 감안해 여유 있게 출발해요.",
  );
  add(
    3,
    "18:30-19:00",
    "bed",
    "호텔 체크인",
    "",
    "미리 보낸 큰 캐리어가 도착했는지 프런트에서 확인해요.",
    2,
  );
  add(
    3,
    "19:30-21:30",
    "food",
    "호안끼엠 야시장 · 타히엔 거리",
    "Tạ Hiện, Hoàn Kiếm, Hà Nội",
    "맥주거리에서 저녁 식사. 다음 날 새벽에 일어나는 골프팀은 밤 10시 전 복귀해요.",
  );
  add(
    4,
    "04:40",
    "bag",
    "기상 · 라운드 준비",
    "",
    "전날 요청한 조식 도시락과 간식, 바람막이, 장갑을 챙겨요.",
    2,
    "골프팀",
  );
  add(
    4,
    "05:15",
    "car",
    "호텔에서 출발",
    "",
    "지훈 · 윤창 · 지영 님과 피닉스 골프 리조트까지 차량으로 약 1시간~1시간 30분 이동해요.",
    2,
    "골프팀",
  );
  add(
    4,
    "06:35",
    "golf",
    "피닉스 CC 체크인",
    "Phoenix Golf Resort, Hòa Bình",
    "락커, 카트, 캐디 배정을 확인하고 티업을 준비해요.",
    -1,
    "골프팀",
  );
  add(
    4,
    "07:00",
    "golf",
    "챔피언 코스 티업",
    "Phoenix Golf Resort, Hòa Bình",
    "3인 플레이 예약 확인 · 골프화, 장갑, 모자",
    -1,
    "골프팀",
  );
  add(
    4,
    "07:30-16:00",
    "wellness",
    "조식 · 실내 수영장 · 스파",
    "",
    "수현 · 리안 님의 호텔 휴식 시간. 수영복과 수건, 여벌 겉옷을 챙겨요.",
    3,
    "호캉스팀",
  );
  add(
    4,
    "11:45-12:30",
    "food",
    "라운드 종료 · 클럽하우스 점심",
    "Phoenix Golf Resort, Hòa Bình",
    "18홀 예상 종료 시각에 맞춰 점심 식사 후 하노이로 출발해요.",
    -1,
    "골프팀",
  );
  add(
    4,
    "14:00",
    "bed",
    "호텔 복귀 후 휴식",
    "",
    "샤워 후 저녁에 합류하기 전까지 쉬어요.",
    3,
    "골프팀",
  );
  add(
    4,
    "17:00-19:30",
    "food",
    "루프탑 노을과 저녁 식사",
    "",
    "두 팀이 다시 만나요. 35층 루프탑과 저녁 식사 예약을 확인하고 따뜻한 겉옷을 준비해요.",
    3,
  );
  add(
    5,
    "08:30-09:30",
    "bed",
    "조식 · 체크아웃 · 짐 정리",
    "",
    "차량에 캐리어를 싣거나 프런트에 보관해요.",
    3,
  );
  add(
    5,
    "10:00-12:00",
    "walk",
    "호안끼엠 호수 산책과 시내 관광",
    "Hoàn Kiếm Lake, Hà Nội",
    "월요일 휴관 여부를 확인한 뒤 문묘, 호아로 수용소, 성 요셉 성당 중에서 골라요.",
  );
  add(
    5,
    "12:30-14:00",
    "food",
    "하노이에서 점심",
    "Hoàn Kiếm, Hà Nội",
    "지영 님 점심시간에 맞춰 가까운 식당에서 합류해요.",
  );
  add(
    5,
    "14:00-16:30",
    "coffee",
    "구시가 카페 투어 · 기념품 쇼핑",
    "Old Quarter, Hanoi",
    "에그커피나 코코넛커피로 쉬어 가고 기념품 구매를 마무리해요.",
  );
  add(
    5,
    "17:00-18:15",
    "food",
    "이른 저녁 식사",
    "Hoàn Kiếm, Hà Nội",
    "공항으로 가기 전 마지막 식사. 보관한 짐을 찾을 시간도 남겨두세요.",
  );
  add(
    5,
    "18:15",
    "car",
    "노이바이 공항으로 출발",
    "Noi Bai International Airport Terminal 2",
    "이동 약 45~60분 · 19시 15분경 T2 도착 예정. 여권과 위탁 수하물 허용량을 확인해요.",
  );
  add(
    5,
    "22:20",
    "plane",
    "하노이 출발",
    "Noi Bai International Airport Terminal 2",
    "9G 410  ·  하노이 T2 → 인천 T1\n기내 숙박 · 게이트와 탑승 시간을 확인해요.",
  );
  add(
    6,
    "04:30",
    "plane",
    "인천국제공항 도착",
    "Incheon International Airport Terminal 1",
    "9G 410  ·  제1여객터미널\n공항버스 첫차 또는 주차 위치를 확인해요.",
  );
  add(
    6,
    "04:30-05:30",
    "bag",
    "입국 심사 · 수하물 수령과 귀가",
    "Incheon International Airport Terminal 1",
    "세관 통과 후 외투와 면세품을 확인하고 한국 유심이나 eSIM으로 전환해요.",
  );
  const shilla: Stay = {
    name: "신라 모노그램 하노이",
    address: "Shilla Monogram Hanoi",
    url: "",
    image: "sm0",
    note: "체크인 15:00 · 체크아웃 12:00",
  };
  const groups = [
    [
      "출발 전",
      "여권과 항공권",
      "유심 또는 eSIM",
      "공항 픽업 차량 확인",
      "호텔 예약 확인서",
      "해외 결제 카드와 환전",
    ],
    [
      "크루즈",
      "선착장과 픽업 시간 확인",
      "1박용 작은 가방과 세면도구",
      "캐리어 이름표와 짐 인계",
      "경량 패딩과 바람막이",
      "멀미약과 상비약",
      "충전기와 보조배터리",
    ],
    [
      "골프와 휴식",
      "썬월드 운영 시간과 입장권",
      "골프 3인 예약 확인",
      "골프화, 장갑, 모자",
      "조식 도시락 요청",
      "수영복, 수건, 여벌 옷",
    ],
    [
      "귀국 전",
      "위탁 수하물 무게 확인",
      "공항 이동 차량 확인",
      "귀가 교통편과 주차 위치",
      "한국 유심 전환",
    ],
  ];
  return {
    title: "하노이 · 하롱베이",
    start: "2027-01-07",
    days: [
      "하노이 입국과 시내 적응",
      "하롱베이 크루즈 첫날",
      "썬월드와 하노이 야시장",
      "피닉스 골프와 호캉스",
      "하노이 시내 투어와 출국",
      "인천 도착과 귀가",
    ],
    steps: s,
    stays: [
      {
        name: "인터컨티넨탈 하노이 랜드마크 72",
        address: "Keangnam Hanoi Landmark Tower, Hanoi",
        image: "ic0",
        url: "",
        note: "얼리 체크인과 짐 보관 문의",
      },
      {
        name: "하롱베이 오버나이트 크루즈",
        address: "Hạ Long Bay",
        image: "ship1",
        url: "",
        note: "선사와 선착장 확인 필요",
      },
      shilla,
      { ...shilla },
      null,
      null,
    ],
    packing: groups.flatMap(([group, ...items], i) =>
      items.map((title, j) => ({
        id: "pack" + i + "_" + j,
        group,
        title,
        checked: false,
      })),
    ),
  };
}
