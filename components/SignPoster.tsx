"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { TLink } from "./Transition";
import { BehanceMark, GmailMark, LinkedInMark } from "./BrandIcons";
import { SIGN_CYCLE, signText } from "@/lib/motion";
import { profile, socials } from "@/lib/data";

/*
 * Illustrated home scene (public/images/home-signs.jpg, 1600×900).
 * Every hotspot is placed in image pixels and converted to % of the stage,
 * so the links stay glued to the artwork at any screen size.
 */
const IMG_W = 1600;
const IMG_H = 900;
const px = (x: number) => `${(x / IMG_W) * 100}%`;
const py = (y: number) => `${(y / IMG_H) * 100}%`;

/** Box centred on (cx, cy) in image pixels. */
const box = (cx: number, cy: number, w: number, h: number): CSSProperties => ({
  left: px(cx - w / 2),
  top: py(cy - h / 2),
  width: px(w),
  height: py(h),
});

const href = (label: string) => socials.find((s) => s.label === label)?.href ?? "#";

/**
 * Traffic-light lamps, top to bottom. `lens` is the SVG matrix that maps a unit
 * circle onto the painted lens, so the colour and icon follow its perspective.
 */
const LAMPS = [
  { label: "LinkedIn", href: href("LinkedIn"), color: "#0a66c2", Mark: LinkedInMark, lens: "matrix(33 16 0 50 1038.3 417.3)", pos: box(1038, 412, 118, 118) },
  { label: "Behance", href: href("Behance"), color: "#1769ff", Mark: BehanceMark, lens: "matrix(36.7 16.7 0 53.5 1046.7 560.7)", pos: box(1047, 555, 122, 122) },
  { label: "Gmail", href: `mailto:${profile.email}`, color: "#ffffff", Mark: GmailMark, lens: "matrix(38 17 0 58 1053.7 713)", pos: box(1054, 708, 122, 122) },
];
/** Unit circle -> the glass of the round mirror. */
const MIRROR = "matrix(168.5 -85.7 0 195.6 636.5 410)";
const LAMP_STEP = 1.4; // seconds each lamp stays lit

export default function SignPoster({ labels }: { labels: string[] }) {
  const text = useRef<HTMLSpanElement>(null);
  const [lit, setLit] = useState(0);
  const [hoverLamp, setHoverLamp] = useState<number | null>(null);

  // yellow sign: scramble-swap between the labels
  useEffect(() => {
    const upper = labels.map((l) => l.toUpperCase());
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let last = "";
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.max(0, now - start) / 1000; // the first frame can be stamped before `start`
      const s = reduce ? upper[Math.floor(t / SIGN_CYCLE) % upper.length] : signText(upper, t, 47, 9);
      if (s !== last && text.current) {
        text.current.textContent = s || " ";
        last = s;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [labels]);

  // traffic light: lamps light up top to bottom
  useEffect(() => {
    const id = window.setInterval(() => setLit((i) => (i + 1) % LAMPS.length), LAMP_STEP * 1000);
    return () => window.clearInterval(id);
  }, []);

  const active = hoverLamp ?? lit;

  return (
    <div className="poster">
      <div className="poster__stage">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="poster__img" src="/images/home-signs.jpg" alt="" draggable={false} />

        {/* artwork painted over the illustration: portrait in the mirror, brand lamps */}
        <svg className="poster__art" viewBox={`0 0 ${IMG_W} ${IMG_H}`} role="img" aria-label={`Portrait of ${profile.name}`}>
          <defs>
            <clipPath id="unit-circle">
              <circle r="1" />
            </clipPath>
            <radialGradient id="lens-shade" cx="0.4" cy="0.32" r="0.75">
              <stop offset="0" stopColor="#fff" stopOpacity="0.22" />
              <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
              <stop offset="1" stopColor="#000" stopOpacity="0.35" />
            </radialGradient>
          </defs>
          <g transform={MIRROR}>
            <g clipPath="url(#unit-circle)">
              {/* 1024×1024 source; its glass is centred on (512, 512). Radius 480 leaves its own rim out. */}
              <image
                href="/images/fawaz-mirror.jpg"
                width="1024"
                height="1024"
                transform="scale(0.0020833) translate(-512 -512)"
              />
            </g>
          </g>
          {LAMPS.map(({ label, color, lens, Mark }, i) => (
            <g key={label} transform={lens} className={`poster__lens${active === i ? " is-on" : ""}`}>
              <circle r="1" fill={color} />
              <Mark />
              <circle r="1" fill="url(#lens-shade)" />
            </g>
          ))}
        </svg>

        {/* yellow street sign -> About */}
        <TLink
          href="/about"
          className="poster__spot poster__yellow"
          style={box(909, 181, 396, 84)}
          data-cursor-label="About"
          aria-label="About"
        >
          <span className="poster__yellow-patch">
            <span className="poster__yellow-text" ref={text} aria-hidden>
              {labels[0]?.toUpperCase()}
            </span>
          </span>
        </TLink>

        {/* round mirror -> Contact */}
        <TLink
          href="/contact"
          className="poster__spot poster__mirror"
          style={box(646, 415, 362, 436)}
          data-cursor-label="Contact"
          aria-label="Contact"
        />

        {/* blue arrow -> Projects */}
        <TLink
          href="/projects"
          className="poster__spot poster__arrow"
          style={box(672, 672, 452, 92)}
          data-cursor-label="Projects"
          aria-label="Projects"
        />

        {/* traffic light lamps -> socials */}
        {LAMPS.map((l, i) => {
          const external = !l.href.startsWith("mailto:");
          return (
            <a
              key={l.label}
              href={l.href}
              target={external ? "_blank" : undefined}
              rel={external ? "noopener noreferrer" : undefined}
              className={`poster__spot poster__lamp${active === i ? " is-on" : ""}`}
              style={{ ...l.pos, ["--lamp" as string]: l.color }}
              data-cursor-label={l.label}
              aria-label={l.label}
              onPointerEnter={() => setHoverLamp(i)}
              onPointerLeave={() => setHoverLamp(null)}
              onFocus={() => setHoverLamp(i)}
              onBlur={() => setHoverLamp(null)}
            >
              <span className="poster__lamp-tag">{l.label}</span>
            </a>
          );
        })}
      </div>
    </div>
  );
}
