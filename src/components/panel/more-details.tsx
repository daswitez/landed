"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

/**
 * On phones, long cards show only their summary; this button reveals the rest.
 * From 1024px everything is always visible and the button is gone. Hidden with CSS
 * (not by skipping the render), so the server HTML needs no screen size and nothing jumps.
 */
export function MoreDetails({ show, hide, children }: { show: string; hide: string; children: ReactNode }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-11 items-center gap-1.5 self-start text-[14px] font-semibold text-brand lg:hidden"
      >
        {open ? hide : show}
        <ChevronDown aria-hidden size={16} strokeWidth={2} className={open ? "rotate-180" : ""} />
      </button>
      <div id={id} className={`flex flex-col gap-4 ${open ? "" : "max-lg:hidden"}`}>
        {children}
      </div>
    </>
  );
}
