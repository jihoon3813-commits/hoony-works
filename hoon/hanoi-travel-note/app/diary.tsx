"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  CalendarDays,
  Camera,
  Check,
  ChevronDown,
  Circle,
  CircleCheck,
  CloudCheck,
  BedDouble,
  MapPin,
  Paperclip,
  Plus,
  NotebookPen,
  Pencil,
  Plane,
  Ship,
  ShoppingBag,
  Utensils,
  Flag,
  Car,
  Footprints,
  Palmtree,
  Coffee,
  Backpack,
  ClipboardCheck,
  StickyNote,
  ArchiveRestore,
  FileText,
  Trash2,
  Download,
  Search,
  LoaderCircle,
  MinusCircle,
  ExternalLink,
  ChevronRight,
  X,
  Info,
  BookOpen,
  Images,
} from "lucide-react";
import {
  fileSrc,
  fileSize,
  isPic,
  fmt,
  freshStep,
  stayFor,
  stayLink,
  mapFor,
  dest,
  statuses,
  sortSteps,
  teams,
  type Plan,
  type Step,
  type Snapshot,
  type Attachment,
} from "./model";
import { Sheet, StayEditor, TripEditor, EventEditor, Save } from "./editors";
import { useDiary } from "./useDiary";
const icons = {
  plane: Plane,
  bed: BedDouble,
  food: Utensils,
  walk: Footprints,
  wellness: Palmtree,
  car: Car,
  boat: Ship,
  golf: Flag,
  shop: ShoppingBag,
  coffee: Coffee,
  bag: Backpack,
};
const sections = ["일정", "숙소", "준비물", "여행 기록"];
const navIcons = [CalendarDays, BedDouble, ClipboardCheck, BookOpen];
const states = [Circle, CircleCheck, MinusCircle];
type Modal = {
  type:
    | "trip"
    | "stay"
    | "edit"
    | "memo"
    | "status"
    | "item"
    | "details"
    | "trash"
    | "pack";
  step?: Step;
  day?: number;
  item?: Attachment;
  packId?: string;
};
function today() {
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  return ["year", "month", "day"]
    .map((k) => p.find((t) => t.type === k)?.value)
    .join("-");
}
function shortDate(v: string, n = 0) {
  const { year, m, n: d } = fmt(v, n);
  return (
    year + ". " + String(m).padStart(2, "0") + ". " + String(d).padStart(2, "0")
  );
}
function stateText(step: Step) {
  return step.vague ? "오후" : step.start;
}
function sameStay(plan: Plan, index: number, other: number) {
  const h = plan.stays[index],
    t = plan.stays[other];
  return (
    !!h &&
    !!t &&
    h.name === t.name &&
    h.url === t.url &&
    h.address === t.address &&
    h.note === t.note
  );
}
function range(plan: Plan, index: number) {
  let first = index,
    last = index;
  while (sameStay(plan, index, first - 1)) first--;
  while (sameStay(plan, index, last + 1)) last++;
  return { first, last, count: last - first + 1 };
}
function Memo({ step, save }: { step: Step; save: (s: Step) => void }) {
  const [note, set] = useState(step.memo);
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        save({ ...step, memo: note });
      }}
    >
      <label>
        {step.title}
        <textarea
          rows={6}
          maxLength={6000}
          value={note}
          placeholder="기억하고 싶은 순간이나 다음에 챙길 내용을 적어보세요."
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <Save label="메모 저장" />
    </form>
  );
}
function PackingEditor({
  item,
  plan,
  save,
}: {
  item?: Plan["packing"][number];
  plan: Plan;
  save: (p: Plan) => void;
}) {
  const [name, set] = useState(item?.title || ""),
    [group, choose] = useState(item?.group || "출발 전");
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        const next = {
          id: item?.id || crypto.randomUUID(),
          title: name.trim(),
          group,
          checked: item?.checked || false,
        };
        save({
          ...plan,
          packing: item
            ? plan.packing.map((i) => (i.id === item.id ? next : i))
            : [...plan.packing, next],
        });
      }}
    >
      <label>
        준비물
        <input
          required
          maxLength={160}
          value={name}
          placeholder="챙길 물건이나 할 일"
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <label>
        분류
        <select value={group} onChange={(e) => choose(e.target.value)}>
          {["출발 전", "크루즈", "골프와 휴식", "귀국 전", "기타"].map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
      </label>
      <Save disabled={!name.trim()} />
      {item && (
        <button
          type="button"
          className="danger"
          onClick={() => {
            if (confirm("준비물에서 지울까요?"))
              save({
                ...plan,
                packing: plan.packing.filter((i) => i.id !== item.id),
              });
          }}
        >
          <Trash2 />
          준비물 삭제
        </button>
      )}
    </form>
  );
}
export default function Diary({
  initial,
  cacheKey,
}: {
  initial: Snapshot;
  cacheKey: string;
}) {
  const {
    plan,
    change,
    files,
    setFiles,
    busy,
    error,
    flush,
    conflict,
    resolve,
  } = useDiary(initial, cacheKey);
  const [day, setDay] = useState(0),
    [tab, setTab] = useState(0),
    [team, group] = useState("전체"),
    [now, setNow] = useState("");
  const [modal, open] = useState<Modal | null>(null),
    [filter, select] = useState("전체"),
    [query, search] = useState("");
  const [upload, setUpload] = useState(""),
    [warning, warn] = useState(""),
    [notice, say] = useState(""),
    [expanded, toggle] = useState<string[]>([]);
  const cam = useRef<HTMLInputElement>(null),
    file = useRef<HTMLInputElement>(null),
    target = useRef(""),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const daybar = useRef<HTMLDivElement>(null);
  const all = plan.steps.filter((s) => !s.hidden).sort(sortSteps),
    todaySteps = all.filter((e) => e.day === day);
  const total = todaySteps.length,
    done = todaySteps.filter((s) => s.status === "완료").length,
    skip = todaySteps.filter((s) => s.status === "안 함").length;
  const showGroup = todaySteps.some((s) => s.team !== "함께");
  const visible = todaySteps.filter(
    (e) =>
      !showGroup || team === "전체" || e.team === "함께" || e.team === team,
  );
  const packed = plan.packing.filter((x) => x.checked).length;
  const left = now
    ? Math.round((Date.parse(plan.start) - Date.parse(now)) / 86400000)
    : 0;
  const badge = !now
    ? ""
    : left > 0
      ? "D-" + left
      : left === 0
        ? "D-Day"
        : left >= -5
          ? "여행 " + (1 - left) + "일차"
          : "여행 완료";
  const hDay = modal?.day ?? day;
  const chosen =
    plan.steps.find((s) => s.id === modal?.step?.id) ?? modal?.step;
  useEffect(() => {
    const date = today();
    setNow(date);
    const current = plan.days.findIndex(
      (_, i) => fmt(plan.start, i).iso === date,
    );
    if (current >= 0) setDay(current);
    const on = () => {
      if (document.visibilityState === "visible") setNow(today());
    };
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, [plan.start]);
  function tell(message: string) {
    say(message);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => say(""), 2400);
  }
  function close() {
    open(null);
  }
  function save(next: Plan) {
    if (change(next)) {
      if (modal?.type === "edit" && modal.step && tab === 0) {
        const event = next.steps.find((s) => s.id === modal.step!.id);
        if (event && !event.hidden) {
          setDay(event.day);
          group("전체");
        }
      }
      close();
    }
  }
  function update(e: Step) {
    change({ ...plan, steps: plan.steps.map((x) => (x.id === e.id ? e : x)) });
  }
  function attach(s: Step, camera = false) {
    if (upload) return;
    target.current = s.id;
    const inp = camera ? cam.current : file.current;
    if (inp) {
      inp.value = "";
      inp.click();
    }
  }
  async function uploadFiles(input: FileList | null) {
    if (!input?.length) return;
    const list = Array.from(input),
      event = target.current;
    const fails: string[] = [];
    setUpload("첨부 준비 중…");
    warn("");
    try {
      if (!(await flush())) {
        warn("일정을 저장한 후 파일을 다시 첨부하세요.");
        return;
      }
      for (const [i, f] of list.entries()) {
        setUpload("파일 업로드 중 " + (i + 1) + " / " + list.length);
        if (!f.size || f.size > 20 * 1024 * 1024) {
          fails.push(f.name + " (파일당 1바이트~20MB)");
          continue;
        }
        try {
          const params = new URLSearchParams({ event, name: f.name });
          const r = await fetch("/api/files?" + params, {
            method: "POST",
            headers: {
              "X-Travel": "1",
              "Content-Type": f.type || "application/octet-stream",
            },
            body: f,
          });
          if (!r.ok) {
            fails.push(f.name);
            continue;
          }
          const item: Attachment = await r.json();
          setFiles((old) => [...old.filter((x) => x.id !== item.id), item]);
        } catch {
          fails.push(f.name);
        }
      }
      if (fails.length)
        warn(
          "첨부하지 못한 파일 · " +
            fails.join(", ") +
            " — 연결과 용량을 확인해 주세요.",
        );
      else tell("파일 " + list.length + "개를 첨부했어요.");
    } finally {
      setUpload("");
    }
  }
  async function removeFile(item: Attachment) {
    if (!confirm(item.name + " 파일을 영구 삭제할까요?")) return;
    try {
      const r = await fetch(fileSrc(item), {
        method: "DELETE",
        headers: { "X-Travel": "1" },
      });
      if (!r.ok) throw new Error();
      setFiles((old) => old.filter((x) => x.id !== item.id));
      close();
      tell("파일을 삭제했어요.");
    } catch {
      window.alert("파일을 삭제하지 못했어요. 다시 시도해 주세요.");
    }
  }
  function go(i: number) {
    setTab(i);
    group("전체");
    window.scrollTo({ top: 0 });
    select("전체");
    search("");
  }
  function chooseDay(i: number) {
    setDay(i);
    group("전체");
    if (daybar.current && daybar.current.getBoundingClientRect().top < 2)
      daybar.current.scrollIntoView({ block: "start" });
  }
  function nav() {
    return (
      <nav aria-label="여행 메뉴">
        {sections.map((s, i) => {
          const Icon = navIcons[i];
          return (
            <button
              key={s}
              className={tab === i ? "active" : ""}
              aria-current={tab === i ? "page" : undefined}
              onClick={() => go(i)}
            >
              <Icon />
              {s}
            </button>
          );
        })}
      </nav>
    );
  }
  function hotel(d: number, compact = false) {
    const stay = plan.stays[d],
      { first, last, count } = range(plan, d);
    return (
      <section className={"panel lodging " + (compact ? "brief" : "")} key={d}>
        <div className="panelhead">
          <span>
            <BedDouble />
            {compact
              ? "이날의 숙소"
              : fmt(plan.start, first).full + " · " + count + "박"}
          </span>
          <button
            className="text"
            onClick={() => open({ type: "stay", day: d })}
          >
            {stay ? <Pencil /> : <Plus />}
            {stay ? "변경" : "등록"}
          </button>
        </div>
        {stay ? (
          <>
            <div className={"staybody " + (!stay.image ? "noimg" : "")}>
              {stay.image && (
                <img
                  src={"/" + stay.image + ".webp"}
                  alt=""
                  className="hotelimg"
                />
              )}
              <div className="stayinfo">
                <h3>{stay.name}</h3>
                <p>
                  {fmt(plan.start, first).short} 체크인 ·{" "}
                  {fmt(plan.start, last + 1).short} 체크아웃
                </p>
                {(!compact || !stay.image) && stay.address && (
                  <p className="muted">{stay.address}</p>
                )}
                {stay.note && <p className="hotelNote">{stay.note}</p>}
              </div>
            </div>
            <div className="hotelActions">
              <a href={stayLink(stay)} target="_blank" rel="noreferrer">
                <MapPin />
                지도 보기
              </a>
              {stay.url && (
                <a href={stay.url} target="_blank" rel="noreferrer">
                  <ExternalLink />
                  숙소 링크
                </a>
              )}
              <button onClick={() => open({ type: "stay", day: d })}>
                <NotebookPen />
                메모
              </button>
            </div>
          </>
        ) : (
          <div className="emptyStay">
            <p>
              {d === 4
                ? "야간 비행 · 기내 숙박"
                : d === 5
                  ? "인천 도착 · 귀가"
                  : "등록한 숙소가 없어요."}
            </p>
          </div>
        )}
      </section>
    );
  }
  function filesFor(e: Step) {
    return files.filter((a) => a.event === e.id);
  }
  function attachmentRow(e: Step) {
    const list = filesFor(e);
    if (!list.length) return null;
    return (
      <div className="thumbs">
        {list.map((a) => (
          <button
            key={a.id}
            aria-label={a.name}
            onClick={() => open({ type: "item", item: a, step: e })}
            className={isPic(a) ? "thumb" : "doc"}
          >
            {isPic(a) ? (
              <img loading="lazy" src={fileSrc(a)} alt={a.name} />
            ) : (
              <>
                <FileText />
                <span>{a.name}</span>
              </>
            )}
          </button>
        ))}
      </div>
    );
  }
  function event(e: Step, record = false) {
    const Icon = icons[e.kind],
      Status = states[statuses.indexOf(e.status)],
      hotelName = stayFor(plan, e)?.name;
    const more = expanded.includes(e.id),
      subtitle = hotelName || e.info.split("\n")[0] || e.place;
    const showInfo =
      e.info.includes("\n") || (!!hotelName && !!e.info) || e.info.length > 30;
    const summary = record
      ? fmt(plan.start, e.day).short + " · " + stateText(e)
      : stateText(e);
    return (
      <article
        key={e.id}
        className={
          "step status" + statuses.indexOf(e.status) + (record ? " logged" : "")
        }
      >
        <div className="time">
          <strong>{summary}</strong>
          {!record && (e.end || e.vague) && (
            <small>{e.vague ? "저녁" : e.end}</small>
          )}
        </div>
        <div className="track">
          <i />
        </div>
        <div className="event">
          <div className="eventline">
            <div className={"category " + e.kind}>
              <Icon />
            </div>
            <div className="explain">
              <button
                className="titleButton"
                onClick={() => open({ type: "details", step: e })}
              >
                {e.team !== "함께" && <em>{e.team}</em>}
                <h3>{e.title}</h3>
              </button>
              {subtitle && (
                <button
                  className={"subtitle " + (more ? "full" : "")}
                  onClick={() =>
                    showInfo
                      ? toggle(
                          more
                            ? expanded.filter((x) => x !== e.id)
                            : [...expanded, e.id],
                        )
                      : open({ type: "details", step: e })
                  }
                >
                  <span>{subtitle}</span>
                  {showInfo && <ChevronDown size={15} />}
                </button>
              )}
            </div>
            <button
              className="status"
              aria-label={e.title + " 실행 여부 " + e.status}
              onClick={() => open({ type: "status", step: e })}
            >
              <Status />
              {e.status}
            </button>
          </div>
          {more && (
            <div className="extra">
              {hotelName ? e.info : e.info.split("\n").slice(1).join("\n")}
              {!hotelName && !e.info.includes("\n") && e.place}
            </div>
          )}
          {e.memo && (
            <button
              className="memoText"
              onClick={() => open({ type: "memo", step: e })}
            >
              <StickyNote />
              {e.memo}
            </button>
          )}
          {attachmentRow(e)}
          <div className="toolbar">
            <button onClick={() => open({ type: "memo", step: e })}>
              <NotebookPen />
              메모
            </button>
            <button disabled={!!upload} onClick={() => attach(e, true)}>
              <Camera />
              촬영
            </button>
            <button disabled={!!upload} onClick={() => attach(e)}>
              <Paperclip />
              첨부
            </button>
            {dest(plan, e) && (
              <a
                aria-label={e.title + " 지도"}
                target="_blank"
                rel="noreferrer"
                href={mapFor(plan, e)}
              >
                <MapPin />
                <span>지도</span>
              </a>
            )}
            <button
              className="push"
              aria-label={e.title + " 수정"}
              onClick={() => open({ type: "edit", step: e })}
            >
              <Pencil />
              <span>수정</span>
            </button>
          </div>
        </div>
      </article>
    );
  }
  const flights = all.filter((s) => s.kind === "plane");
  function flightsPanel() {
    return (
      <section className="panel flights">
        <div className="panelhead">
          <span>
            <Plane />
            항공 일정
          </span>
          <span className="muted">현지 시각</span>
        </div>
        {flights.length ? (
          flights.map((e) => (
            <button key={e.id} onClick={() => open({ type: "edit", step: e })}>
              <span className="flighttime">
                {fmt(plan.start, e.day).short}
                <strong>{e.start}</strong>
              </span>
              <span className="flightname">
                <b>{e.title}</b>
                <small>{e.info.split("\n")[0]}</small>
              </span>
              <ChevronRight />
            </button>
          ))
        ) : (
          <p className="muted">등록한 항공 일정이 없어요.</p>
        )}
      </section>
    );
  }
  function schedule() {
    const dt = fmt(plan.start, day);
    return (
      <>
        <div ref={daybar} className="days" aria-label="여행 날짜">
          {plan.days.map((_, i) => {
            const f = fmt(plan.start, i);
            return (
              <button
                key={i}
                onClick={() => chooseDay(i)}
                aria-pressed={day === i}
                className={now === f.iso ? "isToday" : ""}
              >
                <b>DAY {i + 1}</b>
                <span>
                  {f.short} ({f.w})
                </span>
              </button>
            );
          })}
        </div>
        <div className="columns">
          <div className="agenda">
            <div className="sectionTitle">
              <div>
                <div className="dateLine">
                  {dt.full}
                  <span />
                  완료 {done}/{total}
                  {skip > 0 ? " · 안 함 " + skip : ""}
                </div>
                <h2>
                  {plan.days[day]}
                  <button
                    className="editTiny"
                    onClick={() => open({ type: "trip" })}
                    aria-label="날짜별 제목 변경"
                  >
                    <Pencil />
                  </button>
                </h2>
              </div>
              <button
                className="primary"
                onClick={() => open({ type: "edit", step: freshStep(day) })}
              >
                <Plus />
                일정 추가
              </button>
            </div>
            <div className="progress">
              <i style={{ width: (total ? (done / total) * 100 : 0) + "%" }} />
              <i style={{ width: (total ? (skip / total) * 100 : 0) + "%" }} />
            </div>
            {showGroup && (
              <div className="filters">
                {["전체", ...teams.slice(1)].map((t) => (
                  <button
                    key={t}
                    aria-pressed={team === t}
                    onClick={() => group(t)}
                  >
                    {t}
                    {t !== "전체" ? " + 공통" : ""}
                  </button>
                ))}
              </div>
            )}
            <div className="smallStay">{hotel(day, true)}</div>
            <div className="timeline">
              {visible.map((e) => event(e))}
              {!visible.length && (
                <div className="blank">
                  <CalendarDays />
                  <h3>첫 일정을 추가해 보세요.</h3>
                </div>
              )}
            </div>
            <div className="switcher">
              {day > 0 && (
                <button
                  className="outline"
                  onClick={() => {
                    chooseDay(day - 1);
                    daybar.current?.scrollIntoView();
                  }}
                >
                  이전 날
                </button>
              )}
              {day < 5 && (
                <button
                  className="outline"
                  onClick={() => {
                    chooseDay(day + 1);
                    daybar.current?.scrollIntoView();
                  }}
                >
                  다음 날 · {fmt(plan.start, day + 1).short}
                </button>
              )}
            </div>
          </div>
          <aside>
            <div className="bigStay">{hotel(day, true)}</div>
            {flightsPanel()}
            <button className="panel packShortcut" onClick={() => go(2)}>
              <ClipboardCheck />
              준비물{" "}
              <span>
                {packed} / {plan.packing.length}
              </span>
              <ChevronRight />
            </button>
          </aside>
        </div>
      </>
    );
  }
  const archived = plan.steps.filter((s) => s.hidden);
  const records = all.filter(
    (s) => s.memo || filesFor(s).length || s.status !== "예정",
  );
  const shown = records
    .filter(
      (s) =>
        filter === "전체" ||
        (filter === "메모" && s.memo) ||
        (filter === "사진·파일" && filesFor(s).length) ||
        s.status === filter,
    )
    .filter((s) =>
      [
        s.title,
        s.info,
        s.memo,
        s.place,
        stayFor(plan, s)?.name,
        ...filesFor(s).map((a) => a.name),
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    );
  function journal() {
    return (
      <div className="sub journal">
        <div className="sectionTitle">
          <div>
            <h2>여행 기록</h2>
            <p>
              완료 {all.filter((e) => e.status === "완료").length} · 메모{" "}
              {records.filter((e) => e.memo).length} · 사진과 파일{" "}
              {records.reduce((n, s) => n + filesFor(s).length, 0)}
            </p>
          </div>
          <button className="outline" onClick={() => open({ type: "trash" })}>
            <Trash2 />
            휴지통 {archived.length}
          </button>
        </div>
        <div className="find">
          <Search />
          <input
            placeholder="일정, 메모, 파일 이름 검색"
            aria-label="기록 검색"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </div>
        <div className="filters">
          {["전체", "완료", "안 함", "메모", "사진·파일"].map((f) => (
            <button
              key={f}
              aria-pressed={f === filter}
              onClick={() => select(f)}
            >
              {f}
            </button>
          ))}
        </div>
        {shown.length ? (
          shown.map((s) => event(s, true))
        ) : (
          <div className="blank">
            <Images />
            <h3>
              {records.length
                ? "조건에 맞는 기록이 없어요."
                : "여행의 첫 기록을 남겨보세요."}
            </h3>
            <p>
              일정에서 실행 여부를 표시하거나 메모와 사진을 남기면 여기에
              모여요.
            </p>
            <button className="primary" onClick={() => go(0)}>
              일정 보기
            </button>
          </div>
        )}
      </div>
    );
  }
  function packing() {
    return (
      <div className="sub">
        <div className="sectionTitle">
          <div>
            <h2>여행 준비물</h2>
            <p>
              {packed}개 완료 · {plan.packing.length - packed}개 남음
            </p>
          </div>
          <button className="primary" onClick={() => open({ type: "pack" })}>
            <Plus />
            준비물 추가
          </button>
        </div>
        <div className="progress">
          <i
            style={{
              width: (packed / Math.max(1, plan.packing.length)) * 100 + "%",
            }}
          />
        </div>
        <div className="grid">
          {Array.from(new Set(plan.packing.map((x) => x.group))).map((g) => (
            <section className="panel packing" key={g}>
              <h3>{g}</h3>
              {plan.packing
                .filter((x) => x.group === g)
                .map((x) => (
                  <div key={x.id}>
                    <label>
                      <input
                        type="checkbox"
                        checked={x.checked}
                        onChange={() =>
                          change({
                            ...plan,
                            packing: plan.packing.map((a) =>
                              a.id === x.id ? { ...a, checked: !a.checked } : a,
                            ),
                          })
                        }
                      />
                      <span>{x.title}</span>
                    </label>
                    <button
                      className="icon"
                      aria-label={x.title + " 수정"}
                      onClick={() => open({ type: "pack", packId: x.id })}
                    >
                      <Pencil />
                    </button>
                  </div>
                ))}
            </section>
          ))}
        </div>
      </div>
    );
  }
  function hotels() {
    return (
      <div className="sub">
        <div className="sectionTitle">
          <div>
            <h2>숙소 관리</h2>
            <p>숙소를 바꾸면 연결된 일정의 이름과 지도도 함께 바뀌어요.</p>
          </div>
          <button
            className="primary"
            onClick={() =>
              open({
                type: "stay",
                day: Math.max(
                  0,
                  plan.stays.findIndex((x) => !x),
                ),
              })
            }
          >
            <Plus />
            숙소 등록
          </button>
        </div>
        <div className="grid hotels">
          {plan.stays.map((h, i) =>
            h && !sameStay(plan, i, i - 1) ? hotel(i) : null,
          )}
        </div>
        {!!plan.stays.filter((x) => !x).length && (
          <section className="panel missing">
            <h3>숙소 미등록</h3>
            {plan.stays.map(
              (h, i) =>
                !h && (
                  <button
                    key={i}
                    className="row"
                    onClick={() => open({ type: "stay", day: i })}
                  >
                    {fmt(plan.start, i).full} · {plan.days[i]}
                    <Plus />
                  </button>
                ),
            )}
          </section>
        )}
      </div>
    );
  }
  function dialog(): ReactNode {
    if (!modal) return null;
    if (modal.type === "stay")
      return (
        <Sheet
          title={plan.stays[hDay] ? "숙소 변경" : "숙소 등록"}
          close={close}
        >
          <StayEditor plan={plan} day={hDay} save={save} />
        </Sheet>
      );
    if (modal.type === "trip")
      return (
        <Sheet title="여행 정보 수정" close={close}>
          <TripEditor plan={plan} save={save} />
        </Sheet>
      );
    if (modal.type === "pack")
      return (
        <Sheet
          title={modal.packId ? "준비물 수정" : "준비물 추가"}
          close={close}
        >
          <PackingEditor
            item={plan.packing.find((x) => x.id === modal.packId)}
            plan={plan}
            save={save}
          />
        </Sheet>
      );
    if (modal.type === "trash")
      return (
        <Sheet title="삭제한 일정" close={close}>
          <div className="form">
            {archived.length ? (
              archived.map((e) => (
                <button
                  className="row"
                  key={e.id}
                  onClick={() => {
                    update({ ...e, hidden: false });
                    close();
                    tell("일정을 복원했어요.");
                  }}
                >
                  {fmt(plan.start, e.day).short} · {e.title}
                  <span>
                    <ArchiveRestore />
                    복원
                  </span>
                </button>
              ))
            ) : (
              <p>삭제한 일정이 없어요.</p>
            )}
          </div>
        </Sheet>
      );
    const s = chosen!;
    if (!s) return null;
    if (modal.type === "memo")
      return (
        <Sheet title="메모" close={close}>
          <Memo
            step={s}
            save={(next) => {
              update(next);
              close();
            }}
          />
        </Sheet>
      );
    if (modal.type === "edit")
      return (
        <Sheet
          title={
            plan.steps.some((x) => x.id === s.id) ? "일정 수정" : "일정 추가"
          }
          close={close}
        >
          <EventEditor step={s} plan={plan} save={save} />
        </Sheet>
      );
    if (modal.type === "status")
      return (
        <Sheet title="실행 여부" close={close}>
          <div className="form">
            <b>{s.title}</b>
            {statuses.map((st, i) => {
              const Icon = states[i];
              return (
                <button
                  key={st}
                  className="pickState"
                  aria-pressed={s.status === st}
                  onClick={() => {
                    update({ ...s, status: st });
                    close();
                  }}
                >
                  <Icon />
                  {["예정", "완료", "안 함"][i]}
                  {s.status === st && <Check />}
                </button>
              );
            })}
          </div>
        </Sheet>
      );
    if (modal.type === "details")
      return (
        <Sheet title="일정 상세" close={close}>
          <div className="form details">
            <div className="dateLine">
              {fmt(plan.start, s.day).full} · {stateText(s)}
              {s.end ? " ~ " + s.end : ""} · {s.status}
            </div>
            <h2>{s.title}</h2>
            {stayFor(plan, s) && (
              <button
                className="row"
                onClick={() => open({ type: "stay", day: s.stay })}
              >
                <BedDouble />
                {stayFor(plan, s)?.name}
                <Pencil />
              </button>
            )}
            <p>{s.info}</p>
            {dest(plan, s) && (
              <a
                className="outline"
                target="_blank"
                rel="noreferrer"
                href={mapFor(plan, s)}
              >
                <MapPin />
                구글 지도에서 보기
              </a>
            )}
            {s.memo && <p className="memoText">{s.memo}</p>}
            {attachmentRow(s)}
            <div className="two">
              <button
                className="outline"
                onClick={() => open({ type: "memo", step: s })}
              >
                <NotebookPen />
                메모
              </button>
              <button
                className="outline"
                onClick={() => open({ type: "status", step: s })}
              >
                <CircleCheck />
                실행 여부
              </button>
            </div>
            <div className="two">
              <button
                className="outline"
                disabled={!!upload}
                onClick={() => attach(s, true)}
              >
                <Camera />
                사진 촬영
              </button>
              <button
                className="outline"
                disabled={!!upload}
                onClick={() => attach(s)}
              >
                <Paperclip />
                파일 첨부
              </button>
            </div>
            <small>
              {upload ||
                warning ||
                "사진과 파일은 개당 20MB까지 첨부할 수 있어요."}
            </small>
            <button
              className="primary"
              onClick={() => open({ type: "edit", step: s })}
            >
              <Pencil />
              일정 수정
            </button>
          </div>
        </Sheet>
      );
    if (modal.type === "item" && modal.item) {
      const a = modal.item;
      return (
        <Sheet title="첨부 파일" close={close}>
          <div className="form details">
            {isPic(a) && <img src={fileSrc(a)} className="zoom" alt={a.name} />}
            <h3>{a.name}</h3>
            <p>
              {s.title} · {fileSize(a.size)}
            </p>
            <a className="primary" href={fileSrc(a, true)} download={a.name}>
              <Download />
              파일 다운로드
            </a>
            <button className="danger" onClick={() => removeFile(a)}>
              <Trash2 />
              파일 삭제
            </button>
          </div>
        </Sheet>
      );
    }
  }
  const nights = plan.stays.filter(Boolean).length;
  return (
    <>
      <header className="top">
        <div className="wrap">
          <button className="brand" onClick={() => go(0)}>
            <img src="/favicon.svg" alt="" />
            여행 노트
          </button>
          {nav()}
          <div className={"sync " + (error ? "bad" : "")}>
            {busy ? (
              <LoaderCircle className="spin" />
            ) : error ? (
              <Info />
            ) : (
              <CloudCheck />
            )}
            {busy ? "저장 중" : error ? "저장 대기" : "저장됨"}
          </div>
        </div>
      </header>
      <main className="wrap">
        <section className={"hero " + (tab !== 0 ? "mini" : "")}>
          <div className="tagline">
            <span className="flag" aria-label="베트남 국기">
              ★
            </span>
            베트남{badge && <span className="badge">{badge}</span>}
          </div>
          <h1>{plan.title}</h1>
          <p>
            <CalendarDays />
            {shortDate(plan.start)} –{" "}
            {fmt(plan.start, 5).year !== fmt(plan.start, 0).year
              ? shortDate(plan.start, 5)
              : shortDate(plan.start, 5).slice(6)}
            <i />
            {nights}박 6일
          </p>
          <button className="heroedit" onClick={() => open({ type: "trip" })}>
            <Pencil />
            <span>여행 수정</span>
          </button>
        </section>
        {error && (
          <div className="alert" role="alert">
            {error}
            <button onClick={() => void flush()}>다시 저장</button>
          </div>
        )}
        {warning && (
          <div className="alert" role="alert">
            {warning}
            <button onClick={() => warn("")}>
              <X />
            </button>
          </div>
        )}
        {tab === 0
          ? schedule()
          : tab === 1
            ? hotels()
            : tab === 2
              ? packing()
              : journal()}
      </main>
      <input
        ref={cam}
        type="file"
        hidden
        capture="environment"
        accept="image/*"
        aria-label="사진 촬영"
        onChange={(e) => void uploadFiles(e.target.files)}
      />
      <input
        ref={file}
        type="file"
        hidden
        multiple
        aria-label="사진 및 파일 첨부"
        onChange={(e) => void uploadFiles(e.target.files)}
      />
      {(upload || notice) && (
        <div role="status" className="toast">
          {upload ? <LoaderCircle className="spin" /> : <Check />}
          {upload || notice}
        </div>
      )}
      {conflict ? (
        <Sheet title="다른 기기의 변경 사항" close={() => {}}>
          <div className="form">
            <p>
              다른 기기에서도 일정을 바꿨어요. 어느 내용을 유지할까요? 선택하지
              않은 쪽의 변경 사항은 사라집니다.
            </p>
            <button
              className="primary"
              onClick={() => {
                resolve(false);
                close();
              }}
            >
              다른 기기의 최신 일정 불러오기
            </button>
            <button className="outline" onClick={() => resolve(true)}>
              이 기기의 일정으로 덮어쓰기
            </button>
          </div>
        </Sheet>
      ) : (
        dialog()
      )}
    </>
  );
}
