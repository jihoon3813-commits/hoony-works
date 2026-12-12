"use client";
import { useState, useEffect, useRef, type ReactNode } from "react";
import {
  X,
  Check,
  MapPin,
  Search,
  Link2,
  Trash2,
  LoaderCircle,
} from "lucide-react";
import {
  fmt,
  types,
  labels,
  teams,
  statuses,
  validURL,
  mapURL,
  searchURL,
  type Plan,
  type Step,
  type Stay,
} from "./model";
import { parseLink, pasted } from "./links";
import { opts } from "./useDiary";
export function Sheet({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    d.showModal();
    return () => {
      d.close();
      document.body.style.overflow = old;
    };
  }, []);
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="sheet">
        <header>
          <h2>{title}</h2>
          <button
            className="icon"
            type="button"
            onClick={close}
            aria-label="닫기"
            autoFocus
          >
            <X />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
export function Save({
  label = "저장하기",
  disabled = false,
}: {
  label?: string;
  disabled?: boolean;
}) {
  return (
    <button type="submit" disabled={disabled} className="primary save">
      <Check size={19} />
      {label}
    </button>
  );
}
type Props = { plan: Plan; save: (next: Plan) => void };
export function StayEditor({ day, plan, save }: Props & { day: number }) {
  const before = plan.stays[day];
  const [h, set] = useState<Stay>(
    before || { name: "", url: "", address: "", note: "", image: "" },
  );
  const [input, setInput] = useState(h.url),
    [q, setQ] = useState(day === 1 ? "하롱베이 크루즈" : "하노이 호텔");
  const [msg, status] = useState(""),
    [busy, loading] = useState(false);
  const seq = useRef(0),
    touch = useRef({ name: false, address: false });
  const [dates, pick] = useState(() =>
    plan.stays.map(
      (_, i) =>
        i === day ||
        (!!before &&
          plan.stays
            .slice(Math.min(i, day), Math.max(i, day) + 1)
            .every(
              (s) =>
                s?.name === before.name &&
                s.url === before.url &&
                s.note === before.note &&
                s.address === before.address,
            )),
    ),
  );
  const idx = dates.flatMap((v, i) => (v ? [i] : []));
  const replacing = idx.some(
    (i) => plan.stays[i] && plan.stays[i]?.name !== before?.name,
  );
  function updateLink(input: string) {
    setInput(input);
    const version = ++seq.current;
    status("");
    loading(false);
    touch.current = { name: false, address: false };
    if (!input.trim()) {
      set((old) => ({ ...old, url: "" }));
      return;
    }
    const a = parseLink(input);
    if (!a) {
      set((old) => ({ ...old, url: pasted(input) }));
      status("전체 주소를 붙여 넣어 주세요.");
      return;
    }
    function apply(name: string, address: string) {
      set((old) => ({
        ...old,
        url: a!.url,
        name: touch.current.name ? old.name : name,
        address: touch.current.address ? old.address : address,
        image: before?.name === name ? before.image : "",
        note: old.note === before?.note && name !== before.name ? "" : old.note,
      }));
    }
    apply(a.name, a.address);
    if (a.google && a.name) {
      status("링크에서 숙소명을 찾았어요. 아래 내용을 확인하세요.");
      return;
    }
    loading(true);
    window.setTimeout(async () => {
      if (seq.current !== version) return;
      let result = a;
      try {
        const r = await fetch("/api/hotel", {
          method: "POST",
          headers: opts,
          body: JSON.stringify({ url: a.url }),
          signal: AbortSignal.timeout(8500),
        });
        if (r.ok) {
          const data = (await r.json()) as typeof result;
          if (data.name) result = data;
        }
      } catch {}
      if (seq.current !== version) return;
      apply(result.name, result.address);
      loading(false);
      status(
        result.name
          ? "자동으로 채운 숙소명을 확인하세요."
          : "링크에 이름이 보이지 않아요. 숙소명을 입력하면 링크와 함께 저장돼요.",
      );
    }, 380);
  }
  function commit(stay: Stay | null) {
    if (!idx.length) return;
    if (
      replacing &&
      !window.confirm("선택한 날짜의 다른 숙소도 함께 변경할까요?")
    )
      return;
    save({
      ...plan,
      stays: plan.stays.map((s, i) => (idx.includes(i) ? stay : s)),
    });
  }
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!h.name.trim() || busy) return;
        commit({
          ...h,
          name: h.name.trim(),
          address: h.address.trim(),
          image: h.name.trim() === before?.name ? before.image : "",
        });
      }}
    >
      <div className="finder">
        <label>
          구글에서 숙소 찾기
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="도시나 숙소 이름"
          />
        </label>
        <div className="two">
          <a
            className="outline"
            target="_blank"
            rel="noreferrer"
            href={searchURL(q || "하노이 호텔")}
          >
            <Search />
            구글 검색
          </a>
          <a
            className="outline"
            target="_blank"
            rel="noreferrer"
            href={mapURL(q || "하노이 호텔")}
          >
            <MapPin />
            구글 지도
          </a>
        </div>
      </div>
      <label>
        <span>
          <Link2 />
          숙소 링크
        </span>
        <input
          inputMode="url"
          maxLength={8192}
          placeholder="검색 결과나 지도 공유 링크 붙여넣기"
          value={input}
          onChange={(e) => updateLink(e.target.value)}
          onFocus={(e) => e.currentTarget.select()}
          onPaste={(e) => {
            e.preventDefault();
            updateLink(e.clipboardData.getData("text").trim().slice(0, 8192));
          }}
        />
        <small aria-live="polite">
          {busy ? (
            <>
              <LoaderCircle className="spin" />
              숙소 정보를 불러오는 중…
            </>
          ) : (
            msg || "호텔 상세 페이지나 구글 지도에서 복사한 링크를 넣으세요."
          )}
        </small>
      </label>
      <label>
        숙소명
        <input
          required
          maxLength={220}
          placeholder="숙소명"
          value={h.name}
          onChange={(e) => {
            touch.current.name = true;
            set({ ...h, name: e.target.value });
          }}
        />
      </label>
      <label>
        주소 또는 지도 검색어
        <input
          maxLength={400}
          value={h.address}
          placeholder="선택 입력"
          onChange={(e) => {
            touch.current.address = true;
            set({ ...h, address: e.target.value });
          }}
        />
      </label>
      <fieldset>
        <legend>적용할 숙박일</legend>
        <div className="choice">
          {dates.map((v, i) => (
            <button
              type="button"
              key={i}
              onClick={() => pick(dates.map((x, j) => (i === j ? !x : x)))}
              aria-pressed={v}
            >
              {fmt(plan.start, i).short}
            </button>
          ))}
        </div>
        <small>
          {idx.length
            ? idx.map((i) => fmt(plan.start, i).full).join(" · ") +
              " 숙박에 적용"
            : "하루 이상 선택해 주세요."}
        </small>
      </fieldset>
      <label>
        숙소 메모
        <textarea
          maxLength={1500}
          rows={2}
          value={h.note}
          onChange={(e) => set({ ...h, note: e.target.value })}
          placeholder="체크인 시간, 짐 보관, 예약 번호 등"
        />
      </label>
      <Save
        label="숙소 적용하기"
        disabled={
          !idx.length || busy || !h.name.trim() || (!!h.url && !validURL(h.url))
        }
      />
      {before && (
        <button
          type="button"
          className="danger"
          disabled={!idx.length}
          onClick={() => {
            if (
              confirm(
                "선택한 날짜의 숙소 정보를 지울까요? 일정과 기록은 유지돼요.",
              )
            )
              commit(null);
          }}
        >
          <Trash2 />
          숙소 삭제
        </button>
      )}
    </form>
  );
}
export function EventEditor({ step, plan, save }: Props & { step: Step }) {
  const [e, set] = useState(step),
    exists = plan.steps.some((x) => x.id === e.id);
  function update(values: Partial<Step>) {
    set({ ...e, ...values });
  }
  function commit(value: Step) {
    save({
      ...plan,
      steps: exists
        ? plan.steps.map((x) => (x.id === e.id ? value : x))
        : [...plan.steps, value],
    });
  }
  return (
    <form
      className="form"
      onSubmit={(ev) => {
        ev.preventDefault();
        commit({ ...e, title: e.title.trim() });
      }}
    >
      <label>
        일정 이름
        <input
          required
          maxLength={180}
          value={e.title}
          placeholder="예) 호안끼엠 호수 산책"
          onChange={(ev) => update({ title: ev.target.value })}
        />
      </label>
      <label>
        날짜
        <select
          value={e.day}
          onChange={(ev) => {
            const day = Number(ev.target.value);
            update({ day, stay: e.stay === e.day ? day : e.stay });
          }}
        >
          {plan.days.map((_, i) => (
            <option key={i} value={i}>
              DAY {i + 1} · {fmt(plan.start, i).full}
            </option>
          ))}
        </select>
      </label>
      <div className="two">
        <label>
          시작
          <input
            type="time"
            required
            value={e.start}
            onChange={(ev) => update({ start: ev.target.value, vague: false })}
          />
        </label>
        <label>
          종료 (선택)
          <input
            type="time"
            value={e.end}
            onChange={(ev) => update({ end: ev.target.value, vague: false })}
          />
        </label>
      </div>
      {e.vague && (
        <small>
          오후~저녁 일정으로 표시돼요. 시간을 수정하면 정확한 시각으로 바뀝니다.
        </small>
      )}
      <div className="two">
        <label>
          분류
          <select
            value={e.kind}
            onChange={(ev) => update({ kind: ev.target.value as Step["kind"] })}
          >
            {types.map((t, i) => (
              <option key={t} value={t}>
                {labels[i]}
              </option>
            ))}
          </select>
        </label>
        <label>
          일행
          <select
            value={e.team}
            onChange={(ev) => update({ team: ev.target.value as Step["team"] })}
          >
            {teams.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
      </div>
      <label>
        숙소 연결
        <select
          value={e.stay}
          onChange={(ev) => update({ stay: Number(ev.target.value) })}
        >
          <option value={-1}>직접 장소 입력</option>
          {plan.stays.map((s, i) => (
            <option key={i} value={i}>
              {fmt(plan.start, i).short} · {s?.name || "미등록"}
            </option>
          ))}
        </select>
      </label>
      {e.stay === -1 && (
        <label>
          장소 또는 지도 검색어
          <input
            maxLength={400}
            value={e.place}
            onChange={(ev) => update({ place: ev.target.value })}
            placeholder="선택 입력"
          />
        </label>
      )}
      <label>
        일정 안내
        <textarea
          rows={3}
          maxLength={2400}
          value={e.info}
          placeholder="이동 방법, 항공편 등"
          onChange={(ev) => update({ info: ev.target.value })}
        />
      </label>
      <fieldset>
        <legend>실행 여부</legend>
        <div className="choice">
          {statuses.map((s) => (
            <button
              type="button"
              key={s}
              aria-pressed={s === e.status}
              onClick={() => update({ status: s })}
            >
              {s}
            </button>
          ))}
        </div>
      </fieldset>
      <label>
        내 메모
        <textarea
          value={e.memo}
          rows={3}
          maxLength={6000}
          placeholder="여행 중 기억할 내용"
          onChange={(ev) => update({ memo: ev.target.value })}
        />
      </label>
      <Save
        disabled={!e.title.trim()}
        label={exists ? "변경 사항 저장" : "일정 추가"}
      />
      {exists && (
        <button
          className="danger"
          type="button"
          onClick={() => {
            if (
              confirm("이 일정을 삭제할까요? 여행 기록에서 복원할 수 있어요.")
            )
              commit({ ...step, hidden: true });
          }}
        >
          <Trash2 />
          일정 삭제
        </button>
      )}
    </form>
  );
}
export function TripEditor({ plan, save }: Props) {
  const [p, set] = useState(plan);
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        save(p);
      }}
    >
      <label>
        여행 이름
        <input
          required
          value={p.title}
          maxLength={64}
          onChange={(e) => set({ ...p, title: e.target.value })}
        />
      </label>
      <label>
        출발일
        <input
          type="date"
          min="2000-01-01"
          max="2099-12-20"
          required
          value={p.start}
          onChange={(e) => set({ ...p, start: e.target.value })}
        />
      </label>
      <small>
        출발일을 바꾸면 6일 일정과 숙박일도 함께 이동해요. 실제 예약은 바뀌지
        않아요.
      </small>
      {p.days.map((d, i) => (
        <label key={i}>
          DAY {i + 1} {p.start ? fmt(p.start, i).full : ""}
          <input
            required
            maxLength={100}
            value={d}
            onChange={(e) =>
              set({
                ...p,
                days: p.days.map((old, j) => (i === j ? e.target.value : old)),
              })
            }
          />
        </label>
      ))}
      <Save />
    </form>
  );
}
