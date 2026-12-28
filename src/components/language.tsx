"use client";

import { createContext, use, useCallback, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { LANG_LABELS, translate, type DictKey } from "@/lib/i18n";
import type { Lang } from "@/lib/slots";

const STORAGE_KEY = "avn-lang";

type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (k: DictKey, vars?: Record<string, string>) => string };
const LangContext = createContext<Ctx | null>(null);

// The language picked on this phone is kept in localStorage and wins over the admission default.
const listeners = new Set<() => void>();
function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}
function readSaved(): Lang | null {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === "en" || saved === "ta" || saved === "hi" ? saved : null;
  } catch {
    return null;
  }
}

export function LanguageProvider({ initial, children }: { initial: Lang; children: ReactNode }) {
  const saved = useSyncExternalStore(subscribe, readSaved, () => null);
  const lang = saved ?? initial;

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    try {
      localStorage.setItem(STORAGE_KEY, l);
    } catch {}
    listeners.forEach((cb) => cb());
  }, []);

  const t = useCallback((k: DictKey, vars?: Record<string, string>) => translate(lang, k, vars), [lang]);

  return <LangContext value={{ lang, setLang, t }}>{children}</LangContext>;
}

export function useLang() {
  const ctx = use(LangContext);
  if (!ctx) throw new Error("useLang must be used inside LanguageProvider");
  return ctx;
}

export function LanguageSwitch() {
  const { lang, setLang } = useLang();
  return (
    <div role="group" aria-label="Language" className="flex rounded-full bg-brand-50 p-1 ring-1 ring-brand-100">
      {(Object.keys(LANG_LABELS) as Lang[]).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLang(l)}
          aria-pressed={lang === l}
          className={`rounded-full px-3 py-1 text-xs font-medium transition ${
            lang === l ? "bg-white text-brand-800 shadow-sm" : "text-brand-700/70 hover:text-brand-800"
          }`}
        >
          {LANG_LABELS[l]}
        </button>
      ))}
    </div>
  );
}
