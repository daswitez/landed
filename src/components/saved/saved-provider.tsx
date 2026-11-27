"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

type Saved = {
  /** null while loading */
  signedIn: boolean | null;
  slugs: string[];
  isSaved: (slug: string) => boolean;
  toggle: (slug: string) => void;
  remove: (slug: string) => void;
};

const SavedContext = createContext<Saved | null>(null);

/**
 * Saved homes for the whole site: loaded once from /api/saved, updated optimistically.
 * Signed-out visitors who tap a heart go to sign in and come back to the same page.
 */
export function SavedProvider({ lang, children }: { lang: string; children: ReactNode }) {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [slugs, setSlugs] = useState<string[]>([]);
  const router = useRouter();

  useEffect(() => {
    const ctrl = new AbortController();
    const load = () =>
      fetch("/api/saved", { signal: ctrl.signal, cache: "no-store" })
        .then((r) => (r.ok ? (r.json() as Promise<{ signedIn: boolean; slugs: string[] }>) : { signedIn: false, slugs: [] }))
        .then((d) => {
          setSignedIn(d.signedIn);
          setSlugs(d.slugs);
        })
        .catch(() => {});
    load();
    // The sign-in form announces a new session; this provider lives in the layout and does not remount
    window.addEventListener("landed:session", load);
    return () => {
      ctrl.abort();
      window.removeEventListener("landed:session", load);
    };
  }, []);

  const write = useCallback(async (slug: string, save: boolean) => {
    const res = await fetch(save ? "/api/saved" : `/api/saved?slug=${encodeURIComponent(slug)}`, {
      method: save ? "POST" : "DELETE",
      headers: { "Content-Type": "application/json" },
      body: save ? JSON.stringify({ slug }) : undefined,
    });
    if (res.status === 401) setSignedIn(false);
    if (!res.ok) throw new Error(String(res.status));
  }, []);

  const toggle = useCallback(
    (slug: string) => {
      if (signedIn === false) {
        const here = window.location.pathname + window.location.search;
        router.push(`/${lang}/sign-in?next=${encodeURIComponent(here)}`);
        return;
      }
      const save = !slugs.includes(slug);
      setSlugs((s) => (save ? [slug, ...s] : s.filter((x) => x !== slug)));
      write(slug, save).catch(() =>
        // Undo the optimistic change if the server said no
        setSlugs((s) => (save ? s.filter((x) => x !== slug) : [slug, ...s])),
      );
    },
    [lang, router, signedIn, slugs, write],
  );

  const remove = useCallback(
    (slug: string) => {
      setSlugs((s) => s.filter((x) => x !== slug));
      write(slug, false).catch(() => setSlugs((s) => [slug, ...s]));
    },
    [write],
  );

  const value = useMemo(
    () => ({ signedIn, slugs, isSaved: (slug: string) => slugs.includes(slug), toggle, remove }),
    [signedIn, slugs, toggle, remove],
  );
  return <SavedContext.Provider value={value}>{children}</SavedContext.Provider>;
}

export function useSaved() {
  const ctx = useContext(SavedContext);
  if (!ctx) throw new Error("useSaved must be used inside <SavedProvider>");
  return ctx;
}
