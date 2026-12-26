"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";

function editable(target: EventTarget | null): boolean {
  return target instanceof Element &&
    !!target.closest('input, textarea, select, [contenteditable="true"]');
}

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function Protection({ children, identity, hiddenText }: {
  children: ReactNode; identity: string; hiddenText: string;
}) {
  const [date, setDate] = useState(today);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const block = (event: Event) => {
      if (!editable(event.target)) event.preventDefault();
    };
    const keys = (event: KeyboardEvent) => {
      if (editable(event.target)) return;
      if ((event.ctrlKey || event.metaKey) && ["c", "v", "x", "a", "p", "s"].includes(event.key.toLowerCase())) {
        event.preventDefault();
      }
    };
    const events = ["copy", "cut", "paste", "contextmenu", "dragstart", "selectstart"];
    events.forEach((name) => document.addEventListener(name, block, true));
    document.addEventListener("keydown", keys, true);
    const timer = window.setInterval(() => setDate(today()), 30_000);
    const visibility = () => setDate(today());
    document.addEventListener("visibilitychange", visibility);

    const privacy = (event: Event) => {
      setHidden(Boolean((event as CustomEvent<{ hidden: boolean }>).detail?.hidden));
    };
    window.addEventListener("clearpath-privacy", privacy);
    const native = window as Window & { clearpathPrivacyHidden?: boolean };
    if (native.clearpathPrivacyHidden) setHidden(true);

    return () => {
      events.forEach((name) => document.removeEventListener(name, block, true));
      document.removeEventListener("keydown", keys, true);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("clearpath-privacy", privacy);
    };
  }, []);

  const watermark = useMemo(() => {
    const safe = `${identity}  ·  ${date}`.replace(/[<>&"']/g, (c) => ({
      "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;",
    })[c]!);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="160"><text x="160" y="90" text-anchor="middle" transform="rotate(-20 160 90)" fill="#ffffff" font-family="Arial,sans-serif" font-size="12">${safe}</text></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  }, [identity, date]);

  return (
    <div className="protected">
      <div className={hidden ? "privacy-hidden" : undefined} aria-hidden={hidden || undefined} inert={hidden || undefined}>
        {children}
      </div>
      <div className="watermark" aria-hidden="true" data-testid="watermark" data-watermark={`${identity} · ${date}`} style={{ backgroundImage: watermark }} />
      {hidden && <div className="privacy-cover" role="status">{hiddenText}</div>}
    </div>
  );
}
