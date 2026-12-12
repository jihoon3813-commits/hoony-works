"use client";
import { useEffect, useRef, useState } from "react";
import { planSchema, type Plan, type Snapshot } from "./model";
export const opts = { "Content-Type": "application/json", "X-Travel": "1" };
export function useDiary(initial: Snapshot, cacheKey: string) {
  const [plan, set] = useState(initial.plan),
    [files, setFiles] = useState(initial.files);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [conflict, setConflict] = useState<Snapshot | null>(null);
  const rev = useRef(initial.revision),
    latest = useRef(initial.plan),
    dirty = useRef(false),
    active = useRef<Promise<boolean> | null>(null),
    other = useRef<Snapshot | null>(null);
  function cache() {
    try {
      if (dirty.current)
        localStorage.setItem(
          cacheKey,
          JSON.stringify({ revision: rev.current, plan: latest.current }),
        );
      else localStorage.removeItem(cacheKey);
    } catch {}
  }
  function flush(): Promise<boolean> {
    if (active.current) return active.current;
    if (other.current) return Promise.resolve(false);
    if (!dirty.current) return Promise.resolve(true);
    setBusy(true);
    setError("");
    const task = async () => {
      try {
        while (dirty.current) {
          const next = latest.current;
          const body = JSON.stringify({ plan: next, revision: rev.current });
          const r = await fetch("/api/plan", {
            method: "PUT",
            headers: opts,
            body,
            keepalive: body.length < 20000,
            signal: AbortSignal.timeout(14000),
          });
          const data = (await r.json()) as Snapshot & { error?: string };
          if (r.status === 409) {
            if (JSON.stringify(data.plan) === JSON.stringify(next)) {
              rev.current = data.revision;
              dirty.current = next !== latest.current;
              cache();
              continue;
            }
            other.current = data;
            setConflict(data);
            return false;
          }
          if (!r.ok) throw new Error(data.error || "저장하지 못했어요.");
          rev.current = data.revision;
          dirty.current = next !== latest.current;
          cache();
        }
        return true;
      } catch (e) {
        setError(
          e instanceof Error && /[가-힣]/.test(e.message)
            ? e.message
            : "저장 대기 중 · 인터넷 연결을 확인하세요.",
        );
        return false;
      } finally {
        setBusy(false);
      }
    };
    active.current = task().finally(() => {
      active.current = null;
    });
    return active.current;
  }
  function change(next: Plan) {
    const parsed = planSchema.safeParse(next);
    if (!parsed.success) {
      window.alert(
        "입력란이 비어 있거나 허용 길이를 넘었어요. 날짜와 내용을 확인해 주세요.",
      );
      return false;
    }
    set(parsed.data);
    latest.current = parsed.data;
    dirty.current = true;
    cache();
    void flush();
    return true;
  }
  function resolve(local: boolean) {
    if (!other.current) return;
    const data = other.current;
    rev.current = data.revision;
    setFiles(data.files);
    other.current = null;
    setConflict(null);
    if (local) {
      cache();
      void flush();
    } else {
      dirty.current = false;
      latest.current = data.plan;
      set(data.plan);
      cache();
      setError("");
    }
  }
  useEffect(() => {
    try {
      const pending = JSON.parse(localStorage.getItem(cacheKey) || "null");
      if (pending && planSchema.safeParse(pending.plan).success) {
        rev.current = pending.revision;
        change(pending.plan);
      }
    } catch {}
    async function sync() {
      if (document.visibilityState !== "visible" || other.current) return;
      if (dirty.current) {
        void flush();
        return;
      }
      try {
        const r = await fetch("/api/plan", { cache: "no-store" });
        if (!r.ok) return;
        const s: Snapshot = await r.json();
        if (!dirty.current && s.revision >= rev.current) {
          setFiles(s.files);
          if (s.revision > rev.current) {
            rev.current = s.revision;
            set(s.plan);
            latest.current = s.plan;
          }
        }
      } catch {}
    }
    window.addEventListener("online", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.removeEventListener("online", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [cacheKey]);
  return {
    plan,
    change,
    files,
    setFiles,
    busy,
    error,
    flush,
    conflict,
    resolve,
  };
}
