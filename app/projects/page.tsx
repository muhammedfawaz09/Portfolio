"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { projects } from "@/lib/data";

type Layout = { x: number; w: number; h: number }[];

function computeLayout(vw: number) {
  const S = Math.max(vw, 1150);
  const gap = S * 0.0172;
  let x = 0;
  const items: Layout = projects.map((p) => {
    const w = p.shape === "landscape" ? S * 0.231 : S * 0.134;
    const h = p.shape === "landscape" ? S * 0.136 : S * 0.174;
    const item = { x, w, h };
    x += w + gap;
    return item;
  });
  const maxW = Math.max(...items.map((i) => i.w));
  return { items, total: x, lead: maxW + gap };
}

export default function Projects() {
  const [vw, setVw] = useState(1512);
  const [hover, setHover] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const cards = useRef<(HTMLAnchorElement | null)[]>([]);
  const state = useRef({ current: 0, target: 0, drag: false, startX: 0, startT: 0, moved: 0 });

  useEffect(() => {
    const r = () => setVw(window.innerWidth);
    r();
    window.addEventListener("resize", r);
    return () => window.removeEventListener("resize", r);
  }, []);

  const layout = useMemo(() => computeLayout(vw), [vw]);

  // render loop — positions cards on an endless horizontal loop
  useEffect(() => {
    let raf = 0;
    const s = state.current;
    const loop = () => {
      if (!s.drag) s.target -= 0.35; // gentle drift
      s.current += (s.target - s.current) * 0.085;
      const { items, total, lead } = layout;
      items.forEach((it, i) => {
        const el = cards.current[i];
        if (!el) return;
        let x = (((it.x + s.current) % total) + total) % total;
        x -= lead;
        const vel = s.target - s.current;
        const skew = Math.max(-6, Math.min(6, vel * 0.02));
        el.style.transform = `translate3d(${x}px, ${-it.h / 2}px, 0) skewX(${-skew}deg)`;
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [layout]);

  // wheel + keys
  useEffect(() => {
    const s = state.current;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      s.target -= d * 1.1;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") s.target -= 300;
      if (e.key === "ArrowLeft") s.target += 300;
    };
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const onDown = (e: React.PointerEvent) => {
    const s = state.current;
    s.drag = true;
    s.startX = e.clientX;
    s.startT = s.target;
    s.moved = 0;
    setDragging(true);
  };
  const onMove = (e: React.PointerEvent) => {
    const s = state.current;
    if (!s.drag) return;
    const dx = e.clientX - s.startX;
    s.moved = Math.max(s.moved, Math.abs(dx));
    s.target = s.startT + dx * 1.4;
  };
  const onUp = () => {
    state.current.drag = false;
    setDragging(false);
  };

  const hovered = hover !== null ? projects[hover] : null;

  return (
    <section className="projects">
      <div className="projects__intro">
        <p className="label fade-up">Projects</p>
        <h1 className="projects__heading">
          {["Selected work across", "UI/UX, product design,", "mobile apps and", "web experiences."].map(
            (l, i) => (
              <span key={l} className="reveal-line" style={{ ["--i" as string]: i }}>
                {l}
              </span>
            )
          )}
        </h1>
      </div>

      <div
        className={`track${dragging ? " is-dragging" : ""}${hover !== null ? " has-hover" : ""}`}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerLeave={onUp}
      >
        {projects.map((p, i) => (
          <a
            key={p.slug}
            ref={(el) => {
              cards.current[i] = el;
            }}
            className="card"
            href={p.href}
            target="_blank"
            rel="noopener noreferrer"
            draggable={false}
            style={{ width: layout.items[i].w, height: layout.items[i].h }}
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
            onClick={(e) => {
              // swallow the click that ends a drag; keyboard clicks have detail 0
              if (e.detail !== 0 && state.current.moved > 6) e.preventDefault();
            }}
            aria-label={`${p.title} — ${p.category}`}
            data-cursor-label={dragging ? undefined : "View project"}
          >
            <div className="card__inner" style={{ ["--i" as string]: i }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.image} alt={p.title} draggable={false} loading="eager" />
            </div>
          </a>
        ))}
      </div>

      <div className={`projects__caption${hovered ? "" : " is-empty"}`}>
        <div>
          <p className="label">{hovered?.category ?? " "}</p>
          <strong>{hovered ? `${hovered.title}.` : " "}</strong>
        </div>
      </div>

      <p className="projects__counter fade-up">
        {hover !== null ? String(hover + 1).padStart(2, "0") : "00"} /{" "}
        {String(projects.length).padStart(2, "0")} — Scroll or drag
      </p>
    </section>
  );
}
