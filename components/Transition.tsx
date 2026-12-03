"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type AnchorHTMLAttributes,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import Cursor, { resetCursor } from "./Cursor";
import {
  WIPE_DURATION,
  ease,
  scrambleOut,
  scrambleReveal,
  tween,
  wait,
  wipeAt,
} from "@/lib/motion";

const Ctx = createContext<{ navigate: (href: string) => void; ready: boolean; busy: boolean }>({
  navigate: () => {},
  ready: false,
  busy: false,
});

export const useTransition = () => useContext(Ctx);

/* ------------------------------------------------------------------ */
/* preloader                                                           */
/* ------------------------------------------------------------------ */

const LOADING = ["Loading...", "Almost there...", "Just a moment..."];
const DONE = "Thanks for waiting - all set.";

function wavePath(bottom: number, control: number) {
  return `M 0 0 V ${bottom} Q 50 ${control} 100 ${bottom} V 0 z`;
}

function Preloader({ onEnter, onDone }: { onEnter: () => void; onDone: () => void }) {
  const text = useRef<HTMLSpanElement>(null);
  const path = useRef<SVGPathElement>(null);

  useLayoutEffect(() => {
    const t = text.current;
    const p = path.current;
    if (!t || !p) return;
    const alive = { stopped: false };
    const loop = { stopped: false };
    let entered = false;
    p.setAttribute("d", wavePath(100, 100));
    t.style.opacity = "0";
    t.style.transform = "translateY(6px)";

    const setText = (s: string) => {
      t.textContent = s;
    };

    // Looping "Loading..." words until the minimum time is up.
    const loopWords = async () => {
      for (let i = 0; !loop.stopped && !alive.stopped; i = (i + 1) % LOADING.length) {
        const word = LOADING[i];
        const render = scrambleReveal(word, 0.18, 0.14, 0, 0.22);
        const o0 = Number(t.style.opacity) || 0;
        setText(render(0));
        await tween(
          0.48,
          (k) => {
            setText(render(k));
            const eo = ease.power2Out(k);
            t.style.opacity = String(o0 + (1 - o0) * eo);
            t.style.transform = `translateY(${6 * (1 - eo)}px)`;
          },
          ease.linear,
          loop
        );
        if (loop.stopped) return;
        setText(word);
        await wait(0.36, loop);
        if (loop.stopped) return;
        await tween(
          0.54,
          (k) => {
            setText(scrambleOut(word, k));
            t.style.opacity = String(1 - 0.32 * k);
          },
          ease.power2In,
          loop
        );
        t.style.transform = "translateY(0)";
      }
    };

    const wave = async () => {
      const start = performance.now();
      await new Promise<void>((resolve) => {
        const tick = (now: number) => {
          if (alive.stopped) return resolve();
          const s = (now - start) / 1000;
          const { edge, control } = wipeAt(Math.min(s, WIPE_DURATION), ease.transition);
          p.setAttribute("d", wavePath(edge, control));
          if (!entered && edge <= 26) {
            entered = true;
            onEnter();
          }
          if (s < WIPE_DURATION) requestAnimationFrame(tick);
          else resolve();
        };
        requestAnimationFrame(tick);
      });
    };

    const finish = async () => {
      loop.stopped = true;
      const render = scrambleReveal(DONE, 0.62, 0.34, 6);
      t.style.opacity = "1";
      t.style.transform = "translateY(0)";
      setText(render(0));
      const waveDone = wait(1.15, alive).then(wave);
      await tween(0.52, (k) => setText(render(k)), ease.linear, alive);
      setText(DONE);
      await wait(0.63, alive);
      await tween(
        0.6,
        (k) => {
          setText(scrambleOut(DONE, k));
          t.style.opacity = String(1 - k);
        },
        ease.power2In,
        alive
      );
      setText("");
      await waveDone;
      if (!entered) onEnter();
      if (!alive.stopped) onDone();
    };

    loopWords();
    const fontsReady =
      "fonts" in document
        ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 5000))])
        : Promise.resolve();
    Promise.all([fontsReady, wait(3.5, alive)]).then(() => {
      if (!alive.stopped) finish();
    });

    return () => {
      alive.stopped = true;
      loop.stopped = true;
    };
  }, [onEnter, onDone]);

  return (
    <div className="preloader" aria-live="polite" aria-atomic="true">
      <svg className="preloader__wave" viewBox="0 0 100 100" preserveAspectRatio="xMidYMin slice">
        <path ref={path} fill="#050505" />
      </svg>
      <div className="preloader__inner">
        <span className="preloader__text" ref={text}>
          Loading...
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* page transition                                                     */
/* ------------------------------------------------------------------ */

/**
 * Freeze the current page into a static copy: clone `main`, replace each
 * WebGL canvas with a 2D snapshot, and keep the scroll offset.
 */
function snapshotPage(): HTMLElement | null {
  const main = document.querySelector("main");
  if (!main) return null;
  const clone = main.cloneNode(true) as HTMLElement;
  clone.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
  const src = main.querySelectorAll("canvas");
  const dst = clone.querySelectorAll("canvas");
  src.forEach((c, i) => {
    const d = dst[i];
    if (!d) return;
    d.width = c.width;
    d.height = c.height;
    try {
      d.getContext("2d")?.drawImage(c, 0, 0);
    } catch {
      /* tainted or lost context: leave blank */
    }
  });
  const frame = document.createElement("div");
  frame.className = "page-transition__frame is-ready";
  frame.style.transform = `translateY(${-window.scrollY}px)`;
  frame.appendChild(clone);
  return frame;
}

/** Full screen minus the rising curved hole (even-odd), in CSS pixels. */
function holePath(edge: number, control: number) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const s = h / 100;
  return `M 0 0 H ${w} V ${h} H 0 Z M 0 ${100 * s} V ${edge * s} Q ${w / 2} ${control * s} ${w} ${edge * s} V ${100 * s} Z`;
}

export function TransitionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [ready, setReady] = useState(false);
  const [booted, setBooted] = useState(false);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const pending = useRef<string | null>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const startedAt = useRef(0);
  const kick = useRef<(() => void) | null>(null);

  const onEnter = useCallback(() => {
    document.documentElement.classList.add("is-entered");
    setReady(true);
  }, []);
  const onDone = useCallback(() => setBooted(true), []);

  /** Put a frozen copy of the current page on top, ready to be wiped away. */
  const cover = useCallback(() => {
    const o = overlay.current;
    const sh = shade.current;
    if (!o || !sh) return false;
    const frame = snapshotPage();
    if (!frame) return false;
    sh.replaceChildren(frame);
    sh.style.filter = "brightness(1)";
    o.style.clipPath = "none";
    o.classList.add("is-active");
    busyRef.current = true;
    setBusy(true);
    resetCursor();
    startedAt.current = performance.now();
    return true;
  }, []);

  /** Wipe the frozen copy away to reveal the new route underneath. */
  const reveal = useCallback(() => {
    const o = overlay.current;
    const sh = shade.current;
    if (!o || !sh) return;
    window.scrollTo(0, 0);
    window.dispatchEvent(new CustomEvent("scene:reset-scroll"));
    setReady(true);
    const start = performance.now();
    const tick = (now: number) => {
      const s = (now - start) / 1000;
      const b = ease.power2InOut(Math.min(1, s / 0.5));
      sh.style.filter = `brightness(${1 - 0.68 * b})`;
      const { edge, control } = wipeAt(Math.min(s, WIPE_DURATION), ease.route);
      o.style.clipPath = `path(evenodd, "${holePath(edge, control)}")`;
      if (s < WIPE_DURATION + 0.02) requestAnimationFrame(tick);
      else {
        o.classList.remove("is-active");
        o.style.clipPath = "none";
        sh.replaceChildren();
        busyRef.current = false;
        setBusy(false);
      }
    };
    requestAnimationFrame(tick);
  }, []);

  /** Wait for the new route; if it takes too long to commit, reveal anyway. */
  const awaitRoute = useCallback(
    (target: string) => {
      pending.current = target;
      setReady(false);
      const safety = window.setTimeout(() => {
        if (pending.current) {
          pending.current = null;
          reveal();
        }
      }, 5000);
      kick.current = () => window.clearTimeout(safety);
    },
    [reveal]
  );

  const navigate = useCallback(
    (href: string) => {
      if (href === pathname || busyRef.current) return;
      if (!cover()) {
        router.push(href);
        return;
      }
      awaitRoute(href);
      router.push(href);
    },
    [pathname, cover, awaitRoute, router]
  );

  // New route rendered under the frozen copy: start the wipe.
  useLayoutEffect(() => {
    if (!pending.current) return;
    if (pending.current !== "__pop__" && pending.current !== pathname) return;
    pending.current = null;
    kick.current?.();
    requestAnimationFrame(() => reveal());
  }, [pathname, reveal]);

  // Browser back / forward: freeze before Next swaps the DOM. Window listeners run in
  // registration order, and Next can commit the new route inside its own popstate
  // listener. So register once, in a layout effect (before Next's effect), and read
  // the current values from a ref instead of re-subscribing.
  const onPop = useRef(() => {});
  useLayoutEffect(() => {
    onPop.current = () => {
      if (busyRef.current || !booted || window.location.pathname === pathname) return;
      if (cover()) awaitRoute("__pop__");
    };
  }, [cover, awaitRoute, booted, pathname]);
  useLayoutEffect(() => {
    const handler = () => onPop.current();
    window.addEventListener("popstate", handler);
    return () => window.removeEventListener("popstate", handler);
  }, []);

  return (
    <Ctx.Provider value={{ navigate, ready, busy }}>
      <div className={ready ? "is-ready" : ""}>{children}</div>
      <div className="page-transition" ref={overlay} aria-hidden>
        <div className="page-transition__shade" ref={shade} />
      </div>
      {!booted && <Preloader onEnter={onEnter} onDone={onDone} />}
      <Cursor />
    </Ctx.Provider>
  );
}

export function TLink({
  href,
  children,
  onClick,
  ...rest
}: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const { navigate } = useTransition();
  return (
    <a
      href={href}
      onClick={(e) => {
        onClick?.(e);
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        navigate(href);
      }}
      {...rest}
    >
      {children}
    </a>
  );
}

export function Arrow() {
  return (
    <svg viewBox="0 0 12 12" fill="none" aria-hidden>
      <path d="M2.5 9.5L9.5 2.5M9.5 2.5H4M9.5 2.5V8" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}
