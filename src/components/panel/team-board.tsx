"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/i18n/config";
import type { PanelCopy } from "@/lib/panel-copy";
import { tpl } from "@/lib/tpl";
import { Badge } from "./panel-shell";
import { panelApi } from "./api";

export type Account = {
  id: string;
  email: string;
  full_name: string | null;
  role: "admin" | "agent" | "tenant" | "owner";
  city_id: string | null;
  languages: string[];
};

export function TeamBoard({ lang, accounts, me, cities, commission, p }: { lang: Locale; accounts: Account[]; me: string; cities: { id: string; name: string }[]; commission: number; p: PanelCopy }) {
  const t = p.team;
  return (
    <div className="flex flex-col gap-6">
      <Invite lang={lang} cities={cities} p={p} />
      <Commission initial={commission} p={p} />
      <section className="flex flex-col gap-3" aria-labelledby="users-title">
        <h2 id="users-title" className="m-0 text-[18px] font-semibold">
          {t.users} <span className="font-normal text-ink-muted">({accounts.length})</span>
        </h2>
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {accounts.map((a) => (
            <AccountRow key={a.id} a={a} me={me} cities={cities} p={p} />
          ))}
        </ul>
      </section>
    </div>
  );
}

function AccountRow({ a, me, cities, p }: { a: Account; me: string; cities: { id: string; name: string }[]; p: PanelCopy }) {
  const router = useRouter();
  const t = p.team;
  const [v, setV] = useState({ fullName: a.full_name ?? "", role: a.role, cityId: a.city_id ?? "", languages: a.languages.join(", ") });
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const staff = v.role === "agent" || v.role === "admin";
  const dirty =
    v.fullName !== (a.full_name ?? "") || v.role !== a.role || v.cityId !== (a.city_id ?? "") || v.languages !== a.languages.join(", ");

  async function save() {
    setState("saving");
    try {
      await panelApi(`/api/admin/users/${a.id}`, "PATCH", {
        role: v.role,
        cityId: v.cityId || null,
        ...(v.fullName.trim().length >= 2 ? { fullName: v.fullName.trim() } : {}),
        languages: v.languages
          .split(/[,\s]+/)
          .map((x) => x.trim())
          .filter(Boolean),
      });
      setState("saved");
      router.refresh();
    } catch {
      setState("error");
    }
  }

  return (
    <li className="flex flex-col gap-3 rounded-xl bg-surface p-4 shadow-card">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={a.role === "admin" ? "danger" : a.role === "agent" ? "brand" : "neutral"}>{p.roles[a.role]}</Badge>
        <strong className="text-[15px] font-semibold">{a.full_name || a.email}</strong>
        <span className="text-[13px] text-ink-muted">{a.email}</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="ld-field">
          <span className="ld-field__label">{t.name}</span>
          <input value={v.fullName} maxLength={120} onChange={(e) => setV({ ...v, fullName: e.target.value })} className="ld-field__control ld-field__control--sm" />
        </label>
        <label className="ld-field">
          <span className="ld-field__label">{t.role}</span>
          <select
            value={v.role}
            disabled={a.id === me}
            onChange={(e) => setV({ ...v, role: e.target.value as Account["role"] })}
            className="ld-field__control ld-field__control--sm"
          >
            {(Object.keys(p.roles) as Account["role"][]).map((r) => (
              <option key={r} value={r}>{p.roles[r]}</option>
            ))}
          </select>
        </label>
        {staff && (
          <>
            <label className="ld-field">
              <span className="ld-field__label">{t.city}</span>
              <select value={v.cityId} onChange={(e) => setV({ ...v, cityId: e.target.value })} className="ld-field__control ld-field__control--sm">
                <option value="">{t.noCity}</option>
                {cities.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </label>
            <label className="ld-field">
              <span className="ld-field__label">{t.languages}</span>
              <input value={v.languages} placeholder={t.languagesHint} onChange={(e) => setV({ ...v, languages: e.target.value.toUpperCase() })} className="ld-field__control ld-field__control--sm" />
            </label>
          </>
        )}
      </div>
      {(dirty || state !== "idle") && (
        <div className="flex items-center gap-3">
          <button type="button" className="ld-btn ld-btn--sm ld-btn--primary" disabled={state === "saving" || !dirty} onClick={save}>
            {state === "saving" ? p.common.saving : p.common.save}
          </button>
          <span role="status" className="text-[13px] text-ink-muted">
            {state === "saved" ? p.common.saved : state === "error" ? p.common.error : ""}
          </span>
        </div>
      )}
    </li>
  );
}

function Commission({ initial, p }: { initial: number; p: PanelCopy }) {
  const router = useRouter();
  const [value, setValue] = useState(String(initial));
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  return (
    <form
      className="flex flex-col gap-3 rounded-xl bg-azulejo-100 p-5 sm:flex-row sm:items-end sm:justify-between"
      onSubmit={async (e) => {
        e.preventDefault();
        setState("saving");
        try {
          await panelApi("/api/admin/settings", "PATCH", { commissionPercent: Number(value) });
          setState("saved");
          router.refresh();
        } catch {
          setState("error");
        }
      }}
    >
      <div className="flex max-w-[460px] flex-col gap-1">
        <h2 className="m-0 text-[18px] font-semibold">{p.team.commission}</h2>
        <p className="body-s m-0 text-ink-muted">{p.team.commissionHint}</p>
      </div>
      <div className="flex items-end gap-2">
        <label className="ld-field w-28">
          <span className="sr-only">{p.team.commission}</span>
          <span className="relative">
            <input type="number" min={0} max={100} step={0.01} required value={value} onChange={(e) => setValue(e.target.value)} className="ld-field__control pr-8" />
            <span aria-hidden className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-ink-muted">%</span>
          </span>
        </label>
        <button type="submit" className="ld-btn ld-btn--primary" disabled={state === "saving"}>
          {state === "saving" ? p.common.saving : p.common.save}
        </button>
        <span role="status" className="sr-only">{state === "saved" ? p.common.saved : state === "error" ? p.common.error : ""}</span>
      </div>
    </form>
  );
}

function Invite({ lang, cities, p }: { lang: Locale; cities: { id: string; name: string }[]; p: PanelCopy }) {
  const router = useRouter();
  const t = p.team;
  const [state, setState] = useState<{ kind: "idle" | "saving" | "ok" | "error"; msg?: string }>({ kind: "idle" });
  return (
    <form
      className="flex flex-col gap-4 rounded-xl bg-surface p-5 shadow-card sm:p-6"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const f = new FormData(form);
        const email = String(f.get("email"));
        setState({ kind: "saving" });
        const res = await fetch("/api/admin/invite", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email,
            fullName: f.get("fullName"),
            role: f.get("role"),
            cityId: f.get("cityId") || null,
            languages: String(f.get("languages") || "").split(/[,\s]+/).filter(Boolean),
            lang,
          }),
        }).catch(() => null);
        const d = res ? await res.json().catch(() => ({})) : {};
        if (res?.ok) {
          form.reset();
          setState({ kind: "ok", msg: tpl(d.email === "sent" ? t.invited : t.invitedSimulated, { email }) });
          router.refresh();
        } else setState({ kind: "error", msg: d.error === "already_exists" ? t.alreadyExists : `${p.common.error} ${d.message ?? ""}` });
      }}
    >
      <div className="flex flex-col gap-1">
        <h2 className="m-0 text-[18px] font-semibold">{t.invite}</h2>
        <p className="body-s m-0 text-ink-muted">{t.inviteBody}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label className="ld-field lg:col-span-2">
          <span className="ld-field__label">{t.inviteEmail}</span>
          <input name="email" type="email" required maxLength={200} className="ld-field__control" />
        </label>
        <label className="ld-field">
          <span className="ld-field__label">{t.name}</span>
          <input name="fullName" required minLength={2} maxLength={120} className="ld-field__control" />
        </label>
        <label className="ld-field">
          <span className="ld-field__label">{t.role}</span>
          <select name="role" defaultValue="agent" className="ld-field__control">
            <option value="agent">{p.roles.agent}</option>
            <option value="admin">{p.roles.admin}</option>
          </select>
        </label>
        <label className="ld-field">
          <span className="ld-field__label">{t.city}</span>
          <select name="cityId" defaultValue="" className="ld-field__control">
            <option value="">{t.noCity}</option>
            {cities.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>
        <label className="ld-field sm:col-span-2 lg:col-span-5">
          <span className="ld-field__label">{t.languages}</span>
          <input name="languages" placeholder={t.languagesHint} className="ld-field__control" />
        </label>
      </div>
      {state.msg && (
        <p role="status" className={`m-0 rounded-md px-4 py-3 text-[14px] ${state.kind === "ok" ? "bg-success-100 text-success" : "bg-telha-100"}`}>
          {state.msg}
        </p>
      )}
      <button type="submit" className="ld-btn ld-btn--primary self-start" disabled={state.kind === "saving"}>
        {state.kind === "saving" ? p.common.saving : t.inviteSend}
      </button>
    </form>
  );
}
