"use client";

import { useEffect, useRef, useState } from "react";
import { clamp } from "@/lib/motion";

/*
 * Global cursor layer.
 *
 * - Mouse stalker: an invisible dot that becomes a black "LABEL →" pill when the
 *   pointer is over an element with `data-cursor-label`, or when the 3D scene sends
 *   `cursor:enter` ({ label, arrow }). It hides again on `cursor:leave` / `cursor:reset`.
 * - Sticker preview: a half-transparent sticker that trails the pointer while the
 *   scene sends `sticker:preview` ({ url }); `{ url: null }` hides it.
 *
 * Both are only shown on fine pointers (mouse / trackpad).
 */

const DOT = 18;
const PILL_H = 34;

export function emitCursor(label: string | null, arrow = true) {
  window.dispatchEvent(
    label ? new CustomEvent("cursor:enter", { detail: { label, arrow } }) : new CustomEvent("cursor:leave")
  );
}

export function emitStickerPreview(url: string | null) {
  window.dispatchEvent(new CustomEvent("sticker:preview", { detail: { url } }));
}

export function resetCursor() {
  document.body.style.cursor = "";
  window.dispatchEvent(new CustomEvent("cursor:reset"));
}

export default function Cursor() {
  const stalker = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const preview = useRef<HTMLDivElement>(null);
  const [sticker, setSticker] = useState<string | null>(null);

  useEffect(() => {
    const el = stalker.current;
    const lab = label.current;
    const pv = preview.current;
    if (!el || !lab || !pv) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;

    const size = { w: DOT, h: DOT };
    const pos = { x: 0, y: 0, tx: 0, ty: 0 };
    const pvPos = { x: 0, y: 0, tx: 0, ty: 0 };
    let seen = false;
    let hoverEl: Element | null = null;
    let fromScene = false;
    let pvOn = false;

    const target = (cx: number, cy: number) => {
      pos.tx = clamp(cx - size.w / 2 - 3, 8, window.innerWidth - size.w - 8);
      pos.ty = clamp(cy - size.h - 1, 8, window.innerHeight - size.h - 8);
      pvPos.tx = clamp(cx - 51, 10, window.innerWidth - 112);
      pvPos.ty = clamp(cy - 61, 10, window.innerHeight - 112);
    };
    let last = { x: 0, y: 0 };

    const show = (text: string, arrow: boolean) => {
      lab.textContent = text;
      const w = clamp(Math.ceil(lab.getBoundingClientRect().width + 58), 78, 280);
      size.w = w;
      size.h = PILL_H;
      el.style.setProperty("--w", `${w}px`);
      el.style.setProperty("--h", `${PILL_H}px`);
      el.classList.toggle("has-arrow", arrow);
      el.classList.add("is-on");
      target(last.x, last.y);
    };
    const hide = () => {
      hoverEl = null;
      fromScene = false;
      size.w = DOT;
      size.h = DOT;
      el.style.setProperty("--w", `${DOT}px`);
      el.style.setProperty("--h", `${DOT}px`);
      el.classList.remove("is-on");
    };

    const onMove = (e: PointerEvent) => {
      last = { x: e.clientX, y: e.clientY };
      if (hoverEl && !hoverEl.isConnected) hide();
      target(e.clientX, e.clientY);
      if (!seen) {
        seen = true;
        pos.x = pos.tx;
        pos.y = pos.ty;
        pvPos.x = pvPos.tx;
        pvPos.y = pvPos.ty;
      }
      if (pvOn) pv.classList.add("is-on");
    };
    const onOver = (e: PointerEvent) => {
      const t = (e.target as Element | null)?.closest?.('[data-cursor-label]:not([aria-disabled="true"])');
      if (!t || t === hoverEl) return;
      hoverEl = t;
      fromScene = false;
      const text =
        (t as HTMLElement).dataset.cursorLabel?.trim() ||
        t.getAttribute("aria-label")?.trim() ||
        t.textContent?.replace(/\s+/g, " ").trim() ||
        "Open";
      show(text, true);
    };
    const onOut = (e: PointerEvent) => {
      if (!hoverEl) return;
      const to = e.relatedTarget as Node | null;
      if (to && hoverEl.contains(to)) return;
      if (hoverEl.contains(e.target as Node)) hide();
    };
    const onSceneEnter = (e: Event) => {
      const d = (e as CustomEvent<{ label?: string; arrow?: boolean }>).detail ?? {};
      hoverEl = null;
      fromScene = true;
      show(d.label?.trim() || "Open", d.arrow ?? true);
    };
    const onSceneLeave = () => {
      if (fromScene) hide();
    };
    const onPreview = (e: Event) => {
      const url = (e as CustomEvent<{ url: string | null }>).detail?.url ?? null;
      setSticker(url);
      pvOn = !!url;
      pv.classList.toggle("is-on", pvOn && seen);
    };
    const onDocLeave = () => {
      pv.classList.remove("is-on");
      el.classList.remove("is-on");
    };

    let raf = 0;
    let prev = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const k = 1 - Math.exp(-dt / 0.12); // ≈ 0.42s power3.out follow
      const kp = 1 - Math.exp(-dt / 0.08); // ≈ 0.28s for the sticker
      pos.x += (pos.tx - pos.x) * k;
      pos.y += (pos.ty - pos.y) * k;
      pvPos.x += (pvPos.tx - pvPos.x) * kp;
      pvPos.y += (pvPos.ty - pvPos.y) * kp;
      el.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
      pv.style.transform = `translate3d(${pvPos.x}px, ${pvPos.y}px, 0)`;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    window.addEventListener("pointermove", onMove);
    document.addEventListener("pointerover", onOver);
    document.addEventListener("pointerout", onOut);
    window.addEventListener("cursor:enter", onSceneEnter);
    window.addEventListener("cursor:leave", onSceneLeave);
    window.addEventListener("cursor:reset", hide);
    window.addEventListener("sticker:preview", onPreview);
    document.documentElement.addEventListener("pointerleave", onDocLeave);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerover", onOver);
      document.removeEventListener("pointerout", onOut);
      window.removeEventListener("cursor:enter", onSceneEnter);
      window.removeEventListener("cursor:leave", onSceneLeave);
      window.removeEventListener("cursor:reset", hide);
      window.removeEventListener("sticker:preview", onPreview);
      document.documentElement.removeEventListener("pointerleave", onDocLeave);
    };
  }, []);

  return (
    <>
      <div className="sticker-preview" ref={preview} aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {sticker && <img src={sticker} alt="" draggable={false} />}
      </div>
      <div className="mouse-stalker" ref={stalker} aria-hidden>
        <div className="mouse-stalker__body">
          <span className="mouse-stalker__label" ref={label} />
          <svg className="mouse-stalker__arrow" viewBox="0 0 20 34" fill="none">
            <path d="M10 11 L18 17 L10 23 M0 17 H17" />
          </svg>
        </div>
      </div>
    </>
  );
}
