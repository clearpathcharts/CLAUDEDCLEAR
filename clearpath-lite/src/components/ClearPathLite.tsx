"use client";

import { useEffect, useState, type FormEvent } from "react";
import { isLanguage, languages, readStorage, translator, writeStorage, type Language, type Translate } from "@/lib/i18n";
import { isLesson, lessonGroup, lessonIds, lessonImage, stepCount, type LessonId } from "@/lib/lessons";
import { Protection } from "./Protection";
import { Practice } from "./Practice";

type Route = { page: "lessons" | "lesson" | "practice" | "settings"; id: LessonId };

function parseRoute(): Route {
  const [page, id] = window.location.hash.replace(/^#\/?/, "").split("/");
  if (page === "lesson" && id && isLesson(id)) return { page: "lesson", id };
  if (page === "practice") return { page: "practice", id: id && isLesson(id) ? id : lessonIds[0] };
  if (page === "settings") return { page: "settings", id: lessonIds[0] };
  return { page: "lessons", id: lessonIds[0] };
}

function go(path: string) {
  window.location.hash = `/${path}`;
}

function Picture({ src, alt, className = "" }: { src: string; alt: string; className?: string }) {
  return (
    // Static local illustrations keep the app lightweight.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} className={className} draggable={false} />
  );
}

function LessonPicture({ src, alt, missing }: { src: string; alt: string; missing: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <div className="image-missing">{missing}</div>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} width={src.endsWith(".png") ? 1080 : 320} height={src.endsWith(".png") ? 1350 : 280} draggable={false} onError={() => setFailed(true)} />;
}

function Logo({ t }: { t: Translate }) {
  return <Picture src="/patterns/clearpath-flame.png" alt={t("logoAlt")} className="logo" />;
}

export default function ClearPathLite() {
  const [ready, setReady] = useState(false);
  const [lang, setLang] = useState<Language | null>(null);
  const [route, setRoute] = useState<Route>({ page: "lessons", id: lessonIds[0] });
  const [completed, setCompleted] = useState<LessonId[]>([]);
  const [guest, setGuest] = useState("");
  const [account, setAccount] = useState("");
  const [verifiedAccount, setVerifiedAccount] = useState("");
  const [storageError, setStorageError] = useState(false);

  useEffect(() => {
    const saved = readStorage("clearpath-lite.language");
    if (isLanguage(saved)) setLang(saved);
    setRoute(parseRoute());
    try {
      const done: unknown = JSON.parse(readStorage("clearpath-lite.completed") || "[]");
      if (Array.isArray(done)) setCompleted(done.filter((id): id is LessonId => typeof id === "string" && isLesson(id)));
    } catch { /* Ignore invalid saved progress. */ }
    let id = readStorage("clearpath-lite.guest");
    if (!id) {
      id = Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
      writeStorage("clearpath-lite.guest", id);
    }
    setGuest(id);
    setAccount(readStorage("clearpath-lite.account") || "");
    setReady(true);

    const change = () => {
      setRoute(parseRoute());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", change);
    const sync = (e: StorageEvent) => {
      if (e.key === "clearpath-lite.language" && isLanguage(e.newValue)) setLang(e.newValue);
    };
    window.addEventListener("storage", sync);

    const controller = new AbortController();
    fetch("/api/me", { cache: "no-store", signal: controller.signal })
      .then((r) => r.ok ? r.json() : null)
      .then((d) => { if (typeof d?.accountId === "string") setVerifiedAccount(d.accountId); })
      .catch(() => {});
    return () => {
      controller.abort();
      window.removeEventListener("hashchange", change);
      window.removeEventListener("storage", sync);
    };
  }, []);

  useEffect(() => {
    if (lang) document.documentElement.lang = lang;
  }, [lang]);

  const t = translator(lang || "en");

  function save(key: string, value: string) {
    if (!writeStorage(key, value)) setStorageError(true);
  }

  function chooseLanguage(next: Language) {
    setLang(next);
    save("clearpath-lite.language", next);
  }

  if (!ready) {
    return <main className="initial-loading" role="status"><span className="spinner" /><span className="sr-only">{t("loading")}</span></main>;
  }

  if (!lang) {
    return (
      <main className="language-screen">
        <div className="language-card">
          <div className="brand language-brand"><Logo t={t} /><span>{t("appName")}</span></div>
          <h1>{t("chooseLanguage")}</h1>
          <p className="muted">{t("languageIntro")}</p>
          <div className="language-options">
            {languages.map((l) => (
              <button key={l.id} lang={l.id} onClick={() => chooseLanguage(l.id)}>
                <span>{t(l.label)}</span><span aria-hidden="true">→</span>
              </button>
            ))}
          </div>
          <p className="muted small">{t("languageSaved")}</p>
        </div>
      </main>
    );
  }

  const identity = verifiedAccount || account || `${t("guest")} ${guest}`;
  const protectedPage = route.page === "lesson" || route.page === "practice";

  function finish(id: LessonId) {
    const next = completed.includes(id) ? completed : [...completed, id];
    setCompleted(next);
    save("clearpath-lite.completed", JSON.stringify(next));
    go(`practice/${id}`);
  }

  const content = route.page === "lesson" ? (
    <Lesson key={route.id} id={route.id} t={t} onFinish={() => finish(route.id)} />
  ) : route.page === "practice" ? (
    <Practice key={route.id} t={t} lang={lang} initialPattern={route.id} onReview={(id) => go(`lesson/${id}`)} />
  ) : route.page === "settings" ? (
    <Settings t={t} lang={lang} onLanguage={chooseLanguage} account={verifiedAccount || account}
      verified={!!verifiedAccount} onAccount={(value) => {
        setAccount(value); save("clearpath-lite.account", value);
      }} />
  ) : (
    <LessonList t={t} completed={completed} />
  );

  return (
    <div className="app">
      <header className="header">
        <div className="header-inner">
          <a className="brand" href="#/lessons"><Logo t={t} /><span>{t("appName")}</span></a>
          <nav aria-label={t("navigation")}>
            {(["lessons", "practice", "settings"] as const).map((page) => {
              const active = route.page === page || (page === "lessons" && route.page === "lesson");
              return <a key={page} href={`#/${page}`} className={active ? "active" : ""} aria-current={active ? "page" : undefined}>{t(page)}</a>;
            })}
          </nav>
        </div>
      </header>
      <main className="main">
        {storageError && <p className="feedback error" role="alert">{t("storageError")}</p>}
        {protectedPage ? <Protection identity={identity} hiddenText={t("hidden")}>{content}</Protection> : content}
      </main>
      <footer className="footer">
        <span>{t("appName")}</span>
        <a href="https://clearpathtrader.com" target="_blank" rel="noopener noreferrer">{t("mainSite")} ↗</a>
      </footer>
    </div>
  );
}

function LessonList({ t, completed }: { t: Translate; completed: LessonId[] }) {
  const first = lessonIds[0];
  const count = (id: LessonId) => stepCount(id) === 1 ? t("oneStep") : t("steps", { count: stepCount(id) });
  return (
    <section>
      <div className="page-heading">
        <h1>{t("lessons")}</h1>
        <p>{t("lessonsIntro")}</p>
      </div>
      <a className="featured" href={`#/lesson/${first}`}>
        <div className="featured-copy">
          <span className="eyebrow">{t("startHere")} · 01</span>
          <h2>{t(`name.${first}`)}</h2>
          <span className="muted">{count(first)}{completed.includes(first) ? ` · ${t("completed")}` : ""}</span>
        </div>
        <Picture src={lessonImage(first, 4, "right")} alt="" className="featured-image" />
        <span className="featured-arrow" aria-hidden="true">→</span>
      </a>
      {(["bullish", "bearish"] as const).map((group) => {
        const ids = group === "bullish" ? lessonIds.slice(1, 7) : lessonIds.slice(7);
        return (
          <section className="lesson-group" key={group}>
            <h2 className="group-title">{t(group)}</h2>
            <div className="lesson-grid">
              {ids.map((id) => (
                <a className="lesson-card" key={id} href={`#/lesson/${id}`}>
                  <Picture src={lessonImage(id, 1, "right")} alt="" className="thumbnail" />
                  <div className="lesson-card-copy">
                    <span className="lesson-number">{String(lessonIds.indexOf(id) + 1).padStart(2, "0")}</span>
                    <h3>{t(`name.${id}`)}</h3>
                    <span className="muted small">{count(id)}{completed.includes(id) ? ` · ${t("completed")}` : ""}</span>
                  </div>
                </a>
              ))}
            </div>
          </section>
        );
      })}
      <p className="disclaimer">{t("disclaimer")}</p>
    </section>
  );
}

function Lesson({ id, t, onFinish }: { id: LessonId; t: Translate; onFinish: () => void }) {
  const [step, setStep] = useState(1);
  const total = stepCount(id);
  return (
    <article className="lesson">
      <a className="back-link" href="#/lessons">← {t("allLessons")}</a>
      <div className="lesson-heading">
        <div>
          <span className="eyebrow">{t(lessonGroup(id))}</span>
          <h1>{t(`name.${id}`)}</h1>
        </div>
        <span className="muted">{t("stepOf", { current: step, total })}</span>
      </div>
      <div className="progress" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => <span key={i} className={i < step ? "active" : ""} />)}
      </div>
      <div className="comparison">
        {(["right", "wrong"] as const).map((side) => {
          const captionKey = `${id}.${step}.${side}` as Parameters<Translate>[0];
          return (
            <figure className={`example ${side}`} key={side}>
              <figcaption className="example-label">
                <span aria-hidden="true">{side === "right" ? "✓" : "×"}</span>
                {t(side === "right" ? "rightWay" : "wrongWay")}
              </figcaption>
              <LessonPicture key={`${step}-${side}`} src={lessonImage(id, step, side)}
                alt={`${t(`name.${id}`)} — ${t(side === "right" ? "rightWay" : "wrongWay")}`}
                missing={t("imageUnavailable")} />
              <p>{t(captionKey)}</p>
            </figure>
          );
        })}
      </div>
      <div className="lesson-legend muted small">
        <span><i className="lesson-candle-up" aria-hidden="true" />{t("candleRose")}</span>
        <span><i className="lesson-candle-down" aria-hidden="true" />{t("candleFell")}</span>
      </div>
      <p className="illustration-note muted small">{t("illustration")}</p>
      <div className="lesson-actions">
        <button className="button" onClick={() => step === 1 ? go("lessons") : setStep(step - 1)}>{t("back")}</button>
        <button className="button primary" onClick={() => step === total ? onFinish() : setStep(step + 1)}>
          {step === total ? t("finish") : t("next")} <span aria-hidden="true">→</span>
        </button>
      </div>
      <p className="disclaimer">{t("disclaimer")}</p>
    </article>
  );
}

function Settings({ t, lang, onLanguage, account, verified, onAccount }: {
  t: Translate; lang: Language; onLanguage: (lang: Language) => void;
  account: string; verified: boolean; onAccount: (value: string) => void;
}) {
  const [draft, setDraft] = useState(account);
  const [status, setStatus] = useState<"saved" | "invalidAccount" | null>(null);

  useEffect(() => { setDraft(account); }, [account]);

  function submit(e: FormEvent) {
    e.preventDefault();
    const value = draft.trim();
    if (value && !/^[\p{L}\p{N}._-]{1,40}$/u.test(value)) {
      setStatus("invalidAccount");
      return;
    }
    onAccount(value);
    setStatus("saved");
  }

  return (
    <section className="settings">
      <div className="page-heading"><h1>{t("settings")}</h1></div>
      <section className="settings-section">
        <h2>{t("language")}</h2>
        <div className="settings-languages" role="group" aria-label={t("language")}>
          {languages.map((l) => (
            <button key={l.id} lang={l.id} aria-pressed={lang === l.id}
              className={lang === l.id ? "active" : ""} onClick={() => onLanguage(l.id)}>{t(l.label)}</button>
          ))}
        </div>
        <p className="muted small">{t("languageSaved")}</p>
      </section>
      <section className="settings-section">
        <h2>{t("prices")}</h2>
        <dl className="prices">
          {([
            ["philippines", "pricePh"],
            ["taiwan", "priceTbd"],
            ["hongKong", "priceTbd"],
            ["singapore", "priceTbd"],
          ] as const).map(([country, price]) => (
            <div key={country}><dt>{t(country)}</dt><dd>{t(price)}</dd></div>
          ))}
        </dl>
        <p className="muted small">{t("pricesNote")}</p>
      </section>
      <section className="settings-section">
        <h2>{t("account")}</h2>
        <form onSubmit={submit}>
          <label className="account-field">
            <span>{t("accountId")}</span>
            <div className="symbol-form">
              <input value={draft} disabled={verified} maxLength={40} autoComplete="off"
                onChange={(e) => { setDraft(e.target.value); setStatus(null); }} />
              {!verified && <button className="button" type="submit">{t("save")}</button>}
            </div>
          </label>
          {!verified && <p className="muted small">{t("accountHelp")}</p>}
          {status && <p role="status" className={status === "saved" ? "success" : "error"}>{t(status)}</p>}
        </form>
      </section>
    </section>
  );
}
