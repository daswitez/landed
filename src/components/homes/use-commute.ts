"use client";

import { useEffect, useState } from "react";
import type { CityId } from "@/lib/data/types";
import type { Times } from "@/lib/search/filters";
import type { Area } from "./homes-map";

type Live = { key: string; mins: number | null; times: Times; area: Area | null };

/**
 * Real public-transport minutes from every home in `city` to `anchor`, plus the area
 * reachable in `mins` (via /api/commute → TravelTime). When the API is missing or
 * fails, `state` becomes "off" and callers fall back to straight-line estimates.
 */
export function useCommute(city: CityId, anchor: [number, number] | null, mins: number | null) {
  const [live, setLive] = useState<Live | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "off">("idle");
  const key = anchor ? `${city}:${anchor[0].toFixed(5)},${anchor[1].toFixed(5)}` : "";

  useEffect(() => {
    if (!key || !anchor) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setState("loading");
      try {
        const res = await fetch("/api/commute", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ city, lng: anchor[0], lat: anchor[1], mins }),
          signal: ctrl.signal,
        });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as { times: Times; area: Area | null };
        setLive({ key, mins, times: data.times, area: data.area });
        setState("idle");
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setLive(null);
        setState("off");
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, mins]);

  const current = live && live.key === key ? live : null;
  return {
    times: current?.times ?? null,
    area: current && current.mins === mins ? current.area : null,
    state,
  };
}
