"use client";

import { useSyncExternalStore } from "react";
import { tpl } from "@/lib/tpl";

const read = () => {
  try {
    return sessionStorage.getItem("landed:signup-email") ?? "";
  } catch {
    return "";
  }
};

/** "We sent a link to you@…": the address comes from this tab's sessionStorage, never the URL. */
export function CheckEmailBody({ withEmail, without }: { withEmail: string; without: string }) {
  const email = useSyncExternalStore(() => () => {}, read, () => "");
  if (!email) return <p className="body-l m-0 text-ink-muted">{without}</p>;
  const [before, after = ""] = tpl(withEmail, { email: "\u0000" }).split("\u0000");
  return (
    <p className="body-l m-0 text-ink-muted">
      {before}
      <strong className="font-semibold text-ink">{email}</strong>
      {after}
    </p>
  );
}
