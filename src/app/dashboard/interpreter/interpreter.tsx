"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { LeafMark } from "@/components/brand";
import { INTERPRETER_LANGUAGES, interpreterLanguage, type InterpreterLanguage } from "@/lib/interpreter";
import { INTERPRETER_ERRORS, InterpreterEngine, type Exchange, type StatusKind } from "./engine";
import { ErrorNotice } from "./support";

type PatientOption = { id: number; name: string; room: string; block: string; language: string };

const THERAPIST_LANG_KEY = "avn-interpreter-therapist-lang";

// The therapist's language is remembered on this device (usually the therapist's own tablet).
function subscribeStorage(cb: () => void) {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
}
function readTherapistLang() {
  try {
    return localStorage.getItem(THERAPIST_LANG_KEY);
  } catch {
    return null;
  }
}

export function Interpreter({
  patients,
  initialPatientId,
  hasKey,
}: {
  patients: PatientOption[];
  initialPatientId: number | null;
  hasKey: boolean;
}) {
  const [patientId, setPatientId] = useState<number | null>(initialPatientId);
  const [patientLangPick, setPatientLangPick] = useState<string | null>(null);
  const [therapistLangPick, setTherapistLangPick] = useState<string | null>(null);
  const savedTherapistLang = useSyncExternalStore(subscribeStorage, readTherapistLang, () => null);
  const [engine, setEngine] = useState<InterpreterEngine | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const patient = patients.find((p) => p.id === patientId) ?? null;
  const patientCode = patientLangPick ?? patient?.language ?? "hi";
  const therapistCode = therapistLangPick ?? savedTherapistLang ?? "ta";
  const patientLang = interpreterLanguage(patientCode) ?? INTERPRETER_LANGUAGES[0];
  const therapistLang = interpreterLanguage(therapistCode) ?? INTERPRETER_LANGUAGES[2];
  const same = patientLang.code === therapistLang.code;
  const experimental = patientLang.experimental || therapistLang.experimental;

  // Ending the session (or leaving the page) releases the mic and closes the connection.
  useEffect(() => {
    if (!engine) return;
    return () => engine.stop();
  }, [engine]);

  function start() {
    setError(null);
    try {
      localStorage.setItem(THERAPIST_LANG_KEY, therapistLang.code);
    } catch {}
    const next = new InterpreterEngine(patientLang, therapistLang);
    setEngine(next);
    setStarting(true);
    next
      .start()
      .catch((err: unknown) => {
        setEngine(null);
        // The engine only throws messages that are safe to show.
        setError(err instanceof Error ? err.message : INTERPRETER_ERRORS.unavailable);
      })
      .finally(() => setStarting(false));
  }

  return (
    <>
      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <section className="card p-5">
          {/* The standalone interpreter site has no patient list. */}
          {patients.length > 0 && (
          <label className="mb-4 block">
            <span className="label">Patient</span>
            <select
              className="input mt-1"
              value={patientId ?? ""}
              onChange={(e) => {
                setPatientId(e.target.value ? Number(e.target.value) : null);
                setPatientLangPick(null); // use the new patient's language from their admission
              }}
            >
              <option value="">Walk-in / not on the list</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  Room {p.room} · {p.name}
                </option>
              ))}
            </select>
          </label>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <LanguagePicker
              label="Patient speaks"
              tone="patient"
              value={patientLang.code}
              onChange={setPatientLangPick}
              hint={patient && !patientLangPick ? "From the admission record" : undefined}
            />
            <LanguagePicker
              label="Therapist speaks"
              tone="therapist"
              value={therapistLang.code}
              onChange={setTherapistLangPick}
              hint="Remembered on this device"
            />
          </div>

          <button type="button" className="btn-primary mt-5 w-full py-3.5 text-base" disabled={same || starting || !hasKey} onClick={start}>
            {starting ? "Connecting…" : "Start interpreting"}
          </button>

          <div className="mt-3 space-y-2 text-sm" role="status">
            {!hasKey && <ErrorNotice message={INTERPRETER_ERRORS.unavailable} />}
            {same && <p className="text-accent-700">Choose two different languages.</p>}
            {experimental && !same && (
              <p className="rounded-xl bg-amber-50 px-3 py-2 text-amber-800 ring-1 ring-amber-200">
                {[patientLang, therapistLang].filter((l) => l.experimental).map((l) => l.name).join(" and ")}{" "}
                {patientLang.experimental && therapistLang.experimental ? "are" : "is"} experimental. Try a few sentences with someone who speaks the language before relying on it.
              </p>
            )}
            {error && <ErrorNotice message={error} />}
          </div>
        </section>

        <aside className="card p-5 text-sm text-muted">
          <h2 className="font-semibold text-brand-900">How to use it</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5">
            <li>Place the tablet between the patient and the therapist.</li>
            <li>Speak one at a time. The interpreter repeats each sentence in the other person&apos;s language.</li>
            <li>Wait for the translation to finish before replying. The mic is off while it speaks.</li>
            <li>Nothing is saved. The transcript is cleared when you press End.</li>
          </ol>
          <p className="mt-4 rounded-xl bg-cream px-3 py-2 text-xs">
            A communication aid, not a certified interpreter. Confirm consent, diagnoses and medicine instructions another way.
          </p>
        </aside>
      </div>

      {engine && (
        <LiveSession
          engine={engine}
          patientName={patient ? `${patient.name} · Room ${patient.room}` : null}
          onEnd={() => setEngine(null)}
        />
      )}
    </>
  );
}

function LanguagePicker({
  label,
  tone,
  value,
  onChange,
  hint,
}: {
  label: string;
  tone: "patient" | "therapist";
  value: string;
  onChange: (code: string) => void;
  hint?: string;
}) {
  return (
    <label
      className={`block rounded-2xl border border-line bg-white p-3 ${tone === "patient" ? "border-t-4 border-t-brand-700" : "border-t-4 border-t-accent-500"}`}
    >
      <span className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 block w-full bg-transparent text-lg font-semibold text-ink outline-none"
      >
        {INTERPRETER_LANGUAGES.map((l) => (
          <option key={l.code} value={l.code}>
            {l.name}
            {l.native !== l.name ? ` · ${l.native}` : ""}
            {l.experimental ? " (experimental)" : ""}
          </option>
        ))}
      </select>
      {hint && <span className="mt-0.5 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

const STATUS: Record<StatusKind, { text: string; dot: string }> = {
  connecting: { text: "Connecting…", dot: "bg-muted animate-pulse" },
  listening: { text: "Listening", dot: "bg-leaf-500 animate-pulse" },
  speaking: { text: "Speaking translation", dot: "bg-accent-500 animate-pulse" },
  paused: { text: "Mic paused", dot: "bg-amber-500" },
  error: { text: "Disconnected", dot: "bg-red-600" },
};

/** Full-screen conversation view, so the tablet shows nothing else while in use. */
function LiveSession({ engine, patientName, onEnd }: { engine: InterpreterEngine; patientName: string | null; onEnd: () => void }) {
  const { status, paused, items } = useSyncExternalStore(engine.subscribe, engine.getSnapshot, engine.getSnapshot);
  const levelRef = useRef<HTMLSpanElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const [text, setText] = useState("");
  const { patient, therapist } = engine;

  // Mic level bar, updated outside React for smoothness.
  useEffect(() => {
    let frame = 0;
    const loop = () => {
      if (levelRef.current) levelRef.current.style.transform = `scaleX(${engine.level().toFixed(3)})`;
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [engine]);

  // Keep the screen awake and the page behind from scrolling.
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    const acquire = () => {
      if (document.visibilityState === "visible") {
        navigator.wakeLock
          ?.request("screen")
          .then((l) => (lock = l))
          .catch(() => {});
      }
    };
    acquire();
    document.addEventListener("visibilitychange", acquire);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("visibilitychange", acquire);
      void lock?.release().catch(() => {});
      document.body.style.overflow = overflow;
    };
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [items]);

  const s = STATUS[status];

  return (
    <div className="interpreter-fonts fixed inset-0 z-50 flex flex-col bg-cream" role="dialog" aria-modal="true" aria-label="Interpreter session">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <LeafMark className="size-9 shrink-0" />
            <div className="min-w-0 leading-tight">
              <div className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-brand-900">
                <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[11px] uppercase tracking-wide text-brand-800">Patient</span>
                {patient.name}
                <span className="px-1 text-muted">⇄</span>
                <span className="rounded-full bg-accent-100 px-2 py-0.5 text-[11px] uppercase tracking-wide text-accent-700">Therapist</span>
                {therapist.name}
              </div>
              {patientName && <div className="mt-0.5 truncate text-xs text-muted">{patientName}</div>}
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-full bg-cream px-3.5 py-1.5 text-sm font-medium text-ink ring-1 ring-line">
            <span className={`size-2.5 rounded-full ${s.dot}`} aria-hidden="true" />
            {s.text}
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-4xl flex-col gap-3 px-4 py-5" aria-live="polite">
          {items.map((item) =>
            item.kind === "note" ? (
              item.error ? (
                <ErrorNotice key={item.id} message={item.text} className="mx-auto w-full max-w-xl text-sm" />
              ) : (
                <p key={item.id} className="mx-6 text-center text-sm text-muted">
                  {item.text}
                </p>
              )
            ) : (
              <ExchangeCard key={item.id} item={item} patient={patient} therapist={therapist} />
            ),
          )}
          <div ref={endRef} />
        </div>
      </div>

      <footer className="border-t border-line bg-white pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto grid max-w-4xl gap-3 px-4 py-3">
          <div className="h-1.5 overflow-hidden rounded-full bg-line" aria-hidden="true">
            <span ref={levelRef} className="block h-full origin-left scale-x-0 bg-leaf-500 transition-transform duration-75" />
          </div>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const value = text.trim();
              if (!value) return;
              engine.sendText(value);
              setText("");
            }}
          >
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="input"
              placeholder="Or type a sentence to translate…"
              autoComplete="off"
            />
            <button className="btn-secondary">Send</button>
          </form>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              aria-pressed={paused}
              onClick={() => engine.setPaused(!paused)}
              className={`rounded-full px-4 py-3.5 text-base font-semibold ring-1 transition ${
                paused ? "bg-amber-50 text-amber-800 ring-amber-300" : "bg-white text-ink ring-line hover:bg-brand-50"
              }`}
            >
              {paused ? "Resume mic" : "Pause mic"}
            </button>
            <button type="button" onClick={onEnd} className="rounded-full bg-accent-500 px-4 py-3.5 text-base font-semibold text-white hover:bg-accent-600">
              End
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

function ExchangeCard({ item, patient, therapist }: { item: Exchange; patient: InterpreterLanguage; therapist: InterpreterLanguage }) {
  const fromPatient = item.role === "patient";
  const fromTherapist = item.role === "therapist";
  const who = fromPatient ? `Patient · ${patient.name}` : fromTherapist ? `Therapist · ${therapist.name}` : "Speaker";
  const to = fromPatient ? therapist.name : fromTherapist ? patient.name : "";

  return (
    <article
      className={`max-w-[85%] rounded-2xl border border-line bg-white px-4 py-3 shadow-sm ${
        fromPatient ? "self-start border-l-4 border-l-brand-700" : fromTherapist ? "self-end border-r-4 border-r-accent-500" : "self-center"
      } ${item.done ? "" : "ring-2 ring-leaf-500/30"}`}
    >
      <header className="flex justify-between gap-4 text-[11px] font-semibold uppercase tracking-wide">
        <span className={fromPatient ? "text-brand-700" : fromTherapist ? "text-accent-600" : "text-muted"}>
          {who}
          {item.typed ? " (typed)" : ""}
        </span>
        {to && <span className="text-muted">→ {to}</span>}
      </header>
      <p className="mt-1.5 text-[15px] text-muted">{item.original || "…"}</p>
      {item.translation && <p className="mt-1.5 text-xl font-semibold leading-snug text-ink">{item.translation}</p>}
    </article>
  );
}
