"use client";

import { useEffect } from "react";
import { SessionProvider } from "next-auth/react";

const PRESS_MS = 420;

function PressFeedback() {
  useEffect(() => {
    const timers = new WeakMap<Element, number>();

    const flash = (el: Element) => {
      const prev = timers.get(el);
      if (prev) window.clearTimeout(prev);
      el.classList.remove("is-pressed");
      // reflow so re-click restarts animation
      void (el as HTMLElement).offsetWidth;
      el.classList.add("is-pressed");
      const t = window.setTimeout(() => {
        el.classList.remove("is-pressed");
        timers.delete(el);
      }, PRESS_MS);
      timers.set(el, t);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const target = e.target;
      if (!(target instanceof Element)) return;
      const el = target.closest("button, .btn-like");
      if (!el) return;
      if (el instanceof HTMLButtonElement && el.disabled) return;
      if (el.getAttribute("aria-disabled") === "true") return;
      flash(el);
    };

    document.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
    };
  }, []);

  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider refetchOnWindowFocus={false} refetchInterval={0}>
      <PressFeedback />
      {children}
    </SessionProvider>
  );
}
