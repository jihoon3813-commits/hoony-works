import { validURL } from "./model";
export function pasted(input: string) {
  const a =
    input.trim().match(/https?:\/\/[^\s<>"“”]+/i)?.[0] ||
    input
      .trim()
      .replace(/^((?:[a-z0-9-]+\.)+[a-z]{2,})(\/|$)/i, "https://$1$2");
  return a.replace(/[.,;。]+$/, "");
}
const google = (s: string) =>
  /(^|\.)(google\.(com|co\.kr|com\.vn|co\.jp|co\.uk|com\.hk|com\.sg|co\.th|com\.au)|goo\.gl|share\.google)$/.test(
    s,
  );
function clean(v: string) {
  const s = v
    .replace(/\s+/g, " ")
    .replace(/^\s*(?:loc:|place:)/i, "")
    .replace(
      /\s*[-|–—]\s*(?:Google.*|구글.*|Booking\.com.*|Agoda.*|Hotels\.com.*|Expedia.*|Trip\.com.*|Official Site.*|공식 홈페이지.*)$/i,
      "",
    )
    .trim();
  return /^[-+.\d, @:]+$|^(?:Google(?: Maps| Search)?|구글 지도|Search|호텔|숙소|Hotels?|Maps|null|undefined)$|^(?:https?:|ChIJ|place_id:|cid:|0x\w+:|data=|@)/i.test(
    s,
  ) || s.length < 2
    ? ""
    : s.slice(0, 220);
}
export function parseLink(input: string) {
  let v = pasted(input);
  if (!validURL(v)) return null;
  let u = new URL(v);
  for (let i = 0; i < 3 && google(u.hostname); i++) {
    const expanded =
      u.searchParams.get("url") ||
      u.searchParams.get("link") ||
      u.searchParams.get("q") ||
      "";
    if (!validURL(expanded)) break;
    u = new URL(expanded);
    v = u.href;
  }
  const path = u.pathname
    .split("/")
    .filter(Boolean)
    .map((raw) => {
      try {
        return decodeURIComponent(raw.replace(/\+/g, " "));
      } catch {
        return raw;
      }
    });
  const get = (...names: string[]) =>
    names.map((n) => u.searchParams.get(n)).find(Boolean) || "";
  let name = "",
    address = "";
  if (google(u.hostname)) {
    const index = path.findIndex((p) => /^(place|search|hotels)$/i.test(p));
    const part = index >= 0 ? path[index + 1] : "";
    name = clean(
      part && !/^(@|data=|entity|detail|results|overview)/i.test(part)
        ? part
        : get(
            "query",
            "q",
            "destination",
            "daddr",
            "hotel_name",
            "name",
            "search_query",
          ),
    );
    if (!name && path.includes("dir"))
      name = clean(
        path
          .slice(path.indexOf("dir") + 1)
          .filter((p) => !/^(@|data=)/.test(p))
          .pop() || "",
      );
    if (name.includes(",") && name.split(",")[0].trim().length > 2) {
      const [first, ...parts] = name.split(",");
      name = first.trim();
      address = parts.join(",").trim();
    }
    if (!address) {
      const coords = v.match(/!3d(-?\d{1,3}\.\d+)!4d(-?\d{1,3}\.\d+)/);
      if (coords) address = coords[1] + ", " + coords[2];
    }
  } else {
    name = clean(get("hotelName", "hotel_name", "propertyName", "hotelname"));
    const marker = path.findIndex((x) =>
      /^(hotel|hotels|ho[0-9]+|hotel-detail-\d+)$/i.test(x),
    );
    let slug =
      (/(^|\.)agoda\.com$/.test(u.hostname) && marker > 0
        ? path[marker - 1]
        : "") ||
      path.find((p) => /\.ho?\d+\.Hotel-Information/i.test(p)) ||
      (marker >= 0
        ? marker + 1 < path.length && path[marker + 1].length === 2
          ? path[marker + 2]
          : path[marker + 1]
        : "") ||
      path.find(
        (p) =>
          /(hotel|resort|suite|inn|hostel|villa|cruise|monogram|marriott|sofitel|hyatt|hilton|sheraton|novotel|intercontinental|호텔|리조트)/i.test(
            p,
          ) && p.length > 8,
      ) ||
      "";
    slug = slug
      .replace(/\.ho?\d+\.Hotel-Information.*/i, "")
      .replace(/(\.[a-z]{2}(-[a-z]{2})?)?\.html?$/i, "")
      .replace(/-h\d+$/, "")
      .replace(/[-_]+/g, " ")
      .replace(/\b[a-z]/g, (l) => l.toUpperCase());
    if (
      !name &&
      slug.length > 3 &&
      !/^(?:detail|overview|information|hotel|hotels|index|default|reservation|detail \d+|hotel detail.*|vi vn|en us|ko kr)$/i.test(
        slug,
      )
    )
      name = clean(slug);
  }
  if (!name) {
    const pre = input.split(/https?:\/\//i)[0].trim();
    if (pre && pre !== input.trim()) name = clean(pre.split("\n")[0]);
  }
  return { url: v, name, address, google: google(u.hostname) };
}
export function allowedHost(u: URL) {
  if (u.protocol !== "https:" || u.port || u.username || u.password)
    return false;
  return (
    google(u.hostname) ||
    [
      "booking.com",
      "agoda.com",
      "hotels.com",
      "expedia.com",
      "expedia.co.kr",
      "trip.com",
      "marriott.com",
      "hilton.com",
      "ihg.com",
      "hyatt.com",
      "shillamonogram.com",
      "shillahotels.com",
      "accor.com",
      "airbnb.com",
      "airbnb.co.kr",
      "lottehotel.com",
      "klook.com",
      "traveloka.com",
      "trivago.com",
      "yanolja.com",
      "goodchoice.kr",
      "vinpearl.com",
      "fourseasons.com",
      "shilla.net",
      "panpacific.com",
      "sofitel.com",
    ].some((d) => u.hostname === d || u.hostname.endsWith("." + d))
  );
}
export function metaFromHTML(html: string) {
  let name = "",
    address = "";
  const decode = (s: string) =>
    s
      .replace(/&amp;/g, "&")
      .replace(/&quot;/g, '"')
      .replace(/&#(?:39|x27);/g, "'")
      .replace(/&nbsp;/g, " ")
      .replace(/&#(\d{1,6});/g, (_, n) => String.fromCodePoint(Number(n)))
      .replace(/<[^>]*>/g, " ")
      .trim();
  for (const m of html.matchAll(
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  )) {
    try {
      const json = JSON.parse(m[1]);
      for (const item of [].concat(json["@graph"] || json) as any[]) {
        if (
          !/(hotel|resort|lodging|hostel|accommodation|vacationrental|motel|bedandbreakfast)/i.test(
            String(item["@type"]),
          )
        )
          continue;
        if (typeof item.name === "string") name = clean(decode(item.name));
        const a = item.address || {};
        address = decode(
          typeof a === "string"
            ? a
            : [
                a.streetAddress,
                a.addressLocality,
                a.addressRegion,
                typeof a.addressCountry === "string"
                  ? a.addressCountry
                  : a.addressCountry?.name,
              ]
                .filter(Boolean)
                .join(", "),
        ).slice(0, 400);
        if (name) return { name, address };
      }
    } catch {}
  }
  const tag =
    html.match(/<meta[^>]+(?:og:title|twitter:title)[^>]*>/i)?.[0] || "";
  const title =
    tag.match(/content\s*=\s*["']([^"']+)["']/i)?.[1] ||
    html.match(/<title[^>]*>([^<]{1,380})<\/title>/i)?.[1] ||
    "";
  if (
    !/captcha|access denied|sorry|verify|blocked|error|인증|인간|로봇|로그인|요청|잠시|오류|사이트에|just a moment|please wait|consent|enable javascript|robot|^Google|^Agoda|^Booking.com|^Hotels.com|^Trip.com|^Expedia|^Sign in|^Page not found|^Redirect/i.test(
      title.trim(),
    )
  )
    name = clean(
      decode(title).replace(
        /\s*[|–-]\s*(?:예약|할인|최저가|updated|best price|reviews|prices).*/i,
        "",
      ),
    );
  return { name, address };
}
