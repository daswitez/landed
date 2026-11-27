"use client";

import { useState } from "react";
import type { PanelCopy } from "@/lib/panel-copy";
import { panelApi } from "./api";

/** Internal notes on a lead or owner request; saves on demand. */
export function NotesField({ url, initial, p }: { url: string; initial: string; p: PanelCopy }) {
  const [value, setValue] = useState(initial);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const dirty = value !== initial && state !== "saved";
  return (
    <div className="flex flex-col gap-2">
      <label className="ld-field">
        <span className="ld-field__label">{p.common.notes}</span>
        <textarea
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setState("idle");
          }}
          rows={2}
          maxLength={5000}
          placeholder={p.common.notesHint}
          className="ld-field__control min-h-[72px] py-2.5 text-[14px]"
        />
      </label>
      {(dirty || state !== "idle") && (
        <div className="flex items-center gap-3">
          <button
            type="button"
            className="ld-btn ld-btn--sm ld-btn--secondary"
            disabled={state === "saving"}
            onClick={async () => {
              setState("saving");
              try {
                await panelApi(url, "PATCH", { agentNotes: value });
                setState("saved");
              } catch {
                setState("error");
              }
            }}
          >
            {state === "saving" ? p.common.saving : p.common.save}
          </button>
          <span role="status" className="text-[13px] text-ink-muted">
            {state === "saved" ? p.common.saved : state === "error" ? p.common.error : ""}
          </span>
        </div>
      )}
    </div>
  );
}
