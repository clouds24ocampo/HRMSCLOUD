"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { lookupTagalog, shouldSkipTranslation, type SystemLang } from "@/lib/i18n-tl";

type LanguageContextValue = {
  lang: SystemLang;
  setLang: (next: SystemLang) => void;
  toggleLang: () => void;
  isTranslating: boolean;
};

const LanguageContext = createContext<LanguageContextValue>({
  lang: "en",
  setLang: () => undefined,
  toggleLang: () => undefined,
  isTranslating: false,
});

export function useLanguage() {
  return useContext(LanguageContext);
}

const STORAGE_KEY = "hrms_lang";
const SESSION_CACHE_KEY = "hrms_tl_cache_v1";
const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "CODE", "PRE", "SVG", "TEXTAREA", "CANVAS"]);
const TRANSLATABLE_ATTRS = ["placeholder", "title", "aria-label"] as const;

function readInitialLang(): SystemLang {
  if (typeof window === "undefined") return "en";
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "tl" || saved === "en") return saved;
    const cookieMatch = document.cookie.match(/(?:^|;\s*)hrms_lang=(en|tl)/);
    if (cookieMatch) return cookieMatch[1] as SystemLang;
  } catch {
    // storage blocked
  }
  return "en";
}

function loadClientCache(): Map<string, string> {
  const map = new Map<string, string>();
  if (typeof window === "undefined") return map;
  try {
    const raw = window.sessionStorage.getItem(SESSION_CACHE_KEY);
    if (raw) {
      const entries = JSON.parse(raw) as [string, string][];
      if (Array.isArray(entries)) {
        for (const [k, v] of entries) {
          if (typeof k === "string" && typeof v === "string") map.set(k, v);
        }
      }
    }
  } catch {
    // ignore corrupted cache
  }
  return map;
}

function saveClientCache(map: Map<string, string>) {
  if (typeof window === "undefined") return;
  try {
    const entries = Array.from(map.entries()).slice(-1500);
    window.sessionStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(entries));
  } catch {
    // quota exceeded or disabled
  }
}

function isElementSkipped(el: Element | null): boolean {
  let cur: Element | null = el;
  while (cur) {
    if (SKIP_TAGS.has(cur.tagName)) return true;
    if (cur.hasAttribute("data-no-translate") || cur.getAttribute("translate") === "no") return true;
    cur = cur.parentElement;
  }
  return false;
}

function applyWithWhitespace(original: string, translatedTrimmed: string): string {
  const lead = original.slice(0, original.length - original.trimStart().length);
  const trail = original.slice(original.trimEnd().length);
  return `${lead}${translatedTrimmed}${trail}`;
}

const LANG_EVENT = "hrms-lang-change";

function subscribeLang(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(LANG_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(LANG_EVENT, callback);
  };
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const lang = useSyncExternalStore<SystemLang>(subscribeLang, readInitialLang, () => "en");
  const [isTranslating, setIsTranslating] = useState(false);

  const origTextMapRef = useRef(new WeakMap<Text, string>());
  const appliedTextMapRef = useRef(new WeakMap<Text, string>());
  const origAttrMapRef = useRef(new WeakMap<Element, Record<string, string>>());
  const appliedAttrMapRef = useRef(new WeakMap<Element, Record<string, string>>());
  const cacheRef = useRef<Map<string, string> | null>(null);
  const isApplyingRef = useRef(false);
  const pendingTextsRef = useRef(new Set<string>());
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const langRef = useRef<SystemLang>(lang);

  const getCache = useCallback(() => {
    if (!cacheRef.current) {
      cacheRef.current = loadClientCache();
    }
    return cacheRef.current;
  }, []);

  const setLang = useCallback((next: SystemLang) => {
    langRef.current = next;
    if (next === "en") setIsTranslating(false);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
      document.cookie = `${STORAGE_KEY}=${next}; path=/; max-age=31536000; SameSite=Lax`;
      document.documentElement.lang = next;
      window.dispatchEvent(new Event(LANG_EVENT));
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLang(langRef.current === "tl" ? "en" : "tl");
  }, [setLang]);

  const applyAllInRoot = useCallback(
    (root: Node) => {
      if (langRef.current !== "tl") return;
      const cache = getCache();
      const origTextMap = origTextMapRef.current;
      const appliedTextMap = appliedTextMapRef.current;
      const origAttrMap = origAttrMapRef.current;
      const appliedAttrMap = appliedAttrMapRef.current;

      const translateOneText = (textNode: Text) => {
        if (!textNode.parentElement || isElementSkipped(textNode.parentElement)) return;
        const currentVal = textNode.nodeValue ?? "";
        if (!currentVal.trim()) return;

        // Track original English text; if React updated the node since our last write, refresh original
        let orig = origTextMap.get(textNode);
        const lastApplied = appliedTextMap.get(textNode);
        if (orig === undefined || (lastApplied !== undefined && currentVal !== lastApplied)) {
          orig = currentVal;
          origTextMap.set(textNode, orig);
        }

        if (shouldSkipTranslation(orig)) return;

        const dict = lookupTagalog(orig);
        if (dict !== null) {
          if (currentVal !== dict) {
            isApplyingRef.current = true;
            textNode.nodeValue = dict;
            appliedTextMap.set(textNode, dict);
            isApplyingRef.current = false;
          }
          return;
        }

        const cached = cache.get(orig.trim());
        if (cached) {
          const nextVal = applyWithWhitespace(orig, cached);
          if (currentVal !== nextVal) {
            isApplyingRef.current = true;
            textNode.nodeValue = nextVal;
            appliedTextMap.set(textNode, nextVal);
            isApplyingRef.current = false;
          }
          return;
        }

        pendingTextsRef.current.add(orig.trim());
      };

      const translateElementAttrs = (el: Element) => {
        if (isElementSkipped(el)) return;
        for (const attr of TRANSLATABLE_ATTRS) {
          const cur = el.getAttribute(attr);
          if (!cur || shouldSkipTranslation(cur)) continue;

          const origRec = origAttrMap.get(el) ?? {};
          const appliedRec = appliedAttrMap.get(el) ?? {};
          let orig = origRec[attr];
          if (orig === undefined || (appliedRec[attr] !== undefined && cur !== appliedRec[attr])) {
            orig = cur;
            origRec[attr] = orig;
            origAttrMap.set(el, origRec);
          }

          const dict = lookupTagalog(orig);
          if (dict !== null) {
            if (cur !== dict) {
              isApplyingRef.current = true;
              el.setAttribute(attr, dict);
              appliedRec[attr] = dict;
              appliedAttrMap.set(el, appliedRec);
              isApplyingRef.current = false;
            }
            continue;
          }

          const cached = cache.get(orig.trim());
          if (cached) {
            const nextVal = applyWithWhitespace(orig, cached);
            if (cur !== nextVal) {
              isApplyingRef.current = true;
              el.setAttribute(attr, nextVal);
              appliedRec[attr] = nextVal;
              appliedAttrMap.set(el, appliedRec);
              isApplyingRef.current = false;
            }
            continue;
          }

          pendingTextsRef.current.add(orig.trim());
        }
      };

      if (root.nodeType === Node.TEXT_NODE) {
        translateOneText(root as Text);
        return;
      }

      if (root.nodeType === Node.ELEMENT_NODE) {
        translateElementAttrs(root as Element);
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
        let cur: Node | null = walker.nextNode();
        while (cur) {
          if (cur.nodeType === Node.TEXT_NODE) {
            translateOneText(cur as Text);
          } else if (cur.nodeType === Node.ELEMENT_NODE) {
            translateElementAttrs(cur as Element);
          }
          cur = walker.nextNode();
        }
      }
    },
    [getCache],
  );

  const scheduleFlush = useCallback(() => {
    if (langRef.current !== "tl" || pendingTextsRef.current.size === 0) return;
    if (flushTimerRef.current) return;

    flushTimerRef.current = setTimeout(async () => {
      flushTimerRef.current = null;
      if (langRef.current !== "tl" || pendingTextsRef.current.size === 0) return;

      const batch = Array.from(pendingTextsRef.current);
      pendingTextsRef.current.clear();

      setIsTranslating(true);
      const cache = getCache();
      try {
        for (let i = 0; i < batch.length; i += 80) {
          if (langRef.current !== "tl") break;
          const slice = batch.slice(i, i + 80);
          const res = await fetch("/api/translate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ texts: slice }),
          });
          if (!res.ok) continue;
          const data = (await res.json()) as { translations?: string[] };
          if (Array.isArray(data.translations)) {
            slice.forEach((src, idx) => {
              const tr = data.translations?.[idx];
              if (typeof tr === "string" && tr.trim()) {
                cache.set(src, tr.trim());
              }
            });
          }
        }
        saveClientCache(cache);
        if (langRef.current === "tl" && document.body) {
          applyAllInRoot(document.body);
        }
      } catch {
        // Offline or network hiccup: keep English text cleanly
      } finally {
        setIsTranslating(false);
      }
    }, 60);
  }, [applyAllInRoot, getCache]);

  const restoreEnglish = useCallback(() => {
    if (!document.body) return;
    const origTextMap = origTextMapRef.current;
    const appliedTextMap = appliedTextMapRef.current;
    const origAttrMap = origAttrMapRef.current;
    const appliedAttrMap = appliedAttrMapRef.current;

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let cur: Node | null = walker.nextNode();
    isApplyingRef.current = true;
    try {
      while (cur) {
        if (cur.nodeType === Node.TEXT_NODE) {
          const t = cur as Text;
          const orig = origTextMap.get(t);
          const applied = appliedTextMap.get(t);
          if (orig !== undefined && applied !== undefined && t.nodeValue === applied) {
            t.nodeValue = orig;
          }
          appliedTextMap.delete(t);
        } else if (cur.nodeType === Node.ELEMENT_NODE) {
          const el = cur as Element;
          const origRec = origAttrMap.get(el);
          const appliedRec = appliedAttrMap.get(el);
          if (origRec && appliedRec) {
            for (const attr of TRANSLATABLE_ATTRS) {
              if (origRec[attr] !== undefined && appliedRec[attr] !== undefined && el.getAttribute(attr) === appliedRec[attr]) {
                el.setAttribute(attr, origRec[attr]);
              }
            }
          }
          appliedAttrMap.delete(el);
        }
        cur = walker.nextNode();
      }
    } finally {
      isApplyingRef.current = false;
    }
  }, []);

  useEffect(() => {
    langRef.current = lang;
    if (typeof document === "undefined" || !document.body) return;
    document.documentElement.lang = lang;

    if (lang === "en") {
      pendingTextsRef.current.clear();
      if (flushTimerRef.current) {
        clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
      restoreEnglish();
      return;
    }

    // Translate current DOM immediately + observe future updates
    applyAllInRoot(document.body);
    scheduleFlush();

    const observer = new MutationObserver((mutations) => {
      if (isApplyingRef.current || langRef.current !== "tl") return;
      for (const m of mutations) {
        if (m.type === "characterData") {
          applyAllInRoot(m.target);
        } else if (m.type === "attributes") {
          applyAllInRoot(m.target);
        } else if (m.type === "childList") {
          m.addedNodes.forEach((n) => applyAllInRoot(n));
        }
      }
      scheduleFlush();
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: [...TRANSLATABLE_ATTRS],
    });

    return () => {
      observer.disconnect();
    };
  }, [lang, applyAllInRoot, scheduleFlush, restoreEnglish]);

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, isTranslating: lang === "tl" && isTranslating }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function LanguageToggleButton() {
  const { lang, toggleLang, isTranslating } = useLanguage();
  const isTl = lang === "tl";

  return (
    <button
      type="button"
      onClick={toggleLang}
      data-no-translate
      aria-pressed={isTl}
      title={isTl ? "Switch system language back to English" : "Translate the entire system to Tagalog"}
      className={`inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-semibold transition-colors ${
        isTl
          ? "border-brand bg-brand/10 text-brand hover:bg-brand/15"
          : "border-line bg-surface text-ink hover:border-line-strong hover:bg-bg"
      }`}
    >
      <span aria-hidden="true">{isTl ? "🇵🇭" : "🌐"}</span>
      <span className="hidden sm:inline">{isTl ? "Tagalog · Switch to EN" : "Translate to Tagalog"}</span>
      <span className="sm:hidden">{isTl ? "Tagalog (EN)" : "Tagalog"}</span>
      {isTranslating && (
        <span
          aria-label="Translating"
          className="ml-0.5 inline-block h-2 w-2 animate-pulse rounded-full bg-brand"
        />
      )}
    </button>
  );
}
