"use client";

import { useEffect, type RefObject } from "react";

/**
 * Keeps aria-invalid and aria-describedby in sync with the CSS :user-invalid state
 * inside one form, so screen readers hear the same errors sighted users see.
 * Each field points to its error message with data-error="<id>".
 */
export function useValidityAria(formRef: RefObject<HTMLFormElement | null>) {
  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    const supportsUserInvalid = CSS.supports("selector(:user-invalid)");

    const linkError = (el: HTMLElement, shown: boolean) => {
      const errorId = el.dataset.error;
      if (!errorId) return;
      const ids = (el.getAttribute("aria-describedby") ?? "").split(/\s+/).filter((id) => id && id !== errorId);
      if (shown) ids.push(errorId);
      if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
      else el.removeAttribute("aria-describedby");
    };

    const isField = (t: EventTarget | null): t is HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement =>
      t instanceof HTMLElement && t.matches("input, select, textarea");

    const sync = (el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement) => {
      const invalid = supportsUserInvalid ? el.matches(":user-invalid") : !el.validity.valid;
      el.setAttribute("aria-invalid", String(invalid));
      linkError(el, invalid);
    };

    form.querySelectorAll<HTMLInputElement>("input, select, textarea").forEach((el) => {
      el.setAttribute("aria-invalid", "false");
    });

    const onBlur = (e: Event) => isField(e.target) && sync(e.target);
    const onInput = (e: Event) => {
      if (isField(e.target) && e.target.getAttribute("aria-invalid") === "true") sync(e.target);
    };
    const onInvalid = (e: Event) => isField(e.target) && sync(e.target);

    form.addEventListener("blur", onBlur, true);
    form.addEventListener("change", onBlur, true);
    form.addEventListener("input", onInput);
    form.addEventListener("invalid", onInvalid, true);
    return () => {
      form.removeEventListener("blur", onBlur, true);
      form.removeEventListener("change", onBlur, true);
      form.removeEventListener("input", onInput);
      form.removeEventListener("invalid", onInvalid, true);
    };
  }, [formRef]);
}
