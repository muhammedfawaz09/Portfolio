"use client";

import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { DecalGeometry } from "three/examples/jsm/geometries/DecalGeometry.js";
import { useTransition } from "./Transition";
import { emitCursor, emitStickerPreview } from "./Cursor";
import { signText } from "@/lib/motion";
import { createStickers, shuffle, type StickerArt } from "@/lib/stickers";
import { profile, socials } from "@/lib/data";

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function arrowShape(w: number, h: number, r = 0.06) {
  // arrow pointing left (-x)
  const s = new THREE.Shape();
  const tip = h * 0.55;
  const L = -w / 2;
  const R = w / 2;
  s.moveTo(L, 0);
  s.lineTo(L + tip, h / 2);
  s.lineTo(R - r, h / 2);
  s.quadraticCurveTo(R, h / 2, R, h / 2 - r);
  s.lineTo(R, -h / 2 + r);
  s.quadraticCurveTo(R, -h / 2, R - r, -h / 2);
  s.lineTo(L + tip, -h / 2);
  s.lineTo(L, 0);
  return s;
}

/** ShapeGeometry with UVs normalised to the shape's bounding box. */
function faceGeometry(shape: THREE.Shape) {
  const g = new THREE.ShapeGeometry(shape, 16);
  g.computeBoundingBox();
  const b = g.boundingBox!;
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(
      i,
      (pos.getX(i) - b.min.x) / (b.max.x - b.min.x),
      (pos.getY(i) - b.min.y) / (b.max.y - b.min.y)
    );
  }
  uv.needsUpdate = true;
  return g;
}

function slab(shape: THREE.Shape, depth: number, bevel = 0.03) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 16,
  });
  g.translate(0, 0, -depth / 2);
  return g;
}

function liveCanvas(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  return { canvas, ctx, tex };
}

const FONT = '"helvetica-neue-lt-pro", "Helvetica Neue", Helvetica, Arial, sans-serif';

function condensedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  squeeze: number,
  color: string,
  weight = 800
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.translate(x, y);
  ctx.scale(squeeze, 1);
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

/** Material for a printed, self-lit sign face (matches the reference's settings). */
function signMaterial(tex: THREE.Texture, emissive: number, roughness: number) {
  return new THREE.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    color: "#ffffff",
    emissive: "#ffffff",
    emissiveIntensity: emissive,
    metalness: 0,
    roughness,
    toneMapped: false,
  });
}

/* ------------------------------------------------------------------ */
/* materials                                                           */
/* ------------------------------------------------------------------ */

function useMaterials() {
  return useMemo(
    () => ({
      chrome: new THREE.MeshStandardMaterial({ color: "#f4f4f6", metalness: 1, roughness: 0.1 }),
      darkChrome: new THREE.MeshStandardMaterial({ color: "#2a2a2e", metalness: 1, roughness: 0.18 }),
      arrowRim: new THREE.MeshStandardMaterial({ color: "#7c7c86", metalness: 1, roughness: 0.14 }),
      mirror: new THREE.MeshStandardMaterial({ color: "#5a4f4c", metalness: 1, roughness: 0.04 }),
      plate: new THREE.MeshStandardMaterial({ color: "#9d9da4", metalness: 0.15, roughness: 0.45 }),
      pole: new THREE.MeshStandardMaterial({ color: "#d6d5da", metalness: 0.6, roughness: 0.22 }),
      yellow: new THREE.MeshPhysicalMaterial({
        color: "#ffe81a",
        roughness: 0.32,
        clearcoat: 0.6,
        clearcoatRoughness: 0.2,
      }),
      blackGloss: new THREE.MeshPhysicalMaterial({
        color: "#070707",
        metalness: 0.3,
        roughness: 0.06,
        clearcoat: 1,
        side: THREE.DoubleSide,
      }),
    }),
    []
  );
}

type Mats = ReturnType<typeof useMaterials>;

/* ------------------------------------------------------------------ */
/* parts                                                               */
/* ------------------------------------------------------------------ */

const POLE_R = 0.5;

/* Fixed composition (rig space) — matches the reference home-page angle. */
type V3 = [number, number, number];
type Place = { pos: V3; rot: V3; scale: number };
const CAMERA = { pos: [0, -2.2, 8.5] as V3, look: [0, -0.3, 0] as V3, fov: 38 };
const YELLOW: Place = { pos: [0.42, 1.38, 0.75], rot: [0.12, -0.12, -0.27], scale: 0.86 };
const CONTACT: Place = { pos: [-1.2, -0.36, 0.4], rot: [0.05, Math.PI - 0.85, -0.3], scale: 0.88 };
const LIGHT: Place = { pos: [1.26, -0.89, 0.35], rot: [0, 0.35, 0], scale: 0.9 };
const BLUE: Place = { pos: [-1.4, -2.2, 0.7], rot: [0, 0.15, 0.17], scale: 0.52 };
const POLE = {
  clamps: [[1.21, true], [-0.67, true], [-1.38, false], [-1.67, false]] as [number, boolean][],
  plate: [-0.09, -1.93, -0.56] as V3,
  eyesY: -0.97,
};

type PageLabel = "About" | "Projects" | "Contact";
type LinkLabel = "Behance" | "LinkedIn" | "Email";
type NavLabel = PageLabel | LinkLabel;
const NAV: Record<PageLabel, string> = { About: "/about", Projects: "/projects", Contact: "/contact" };
/** Traffic-light lamps, top to bottom. */
const LAMP_LINKS: { label: LinkLabel; href: string }[] = [
  { label: "Behance", href: socials.find((s) => s.label === "Behance")?.href ?? "" },
  { label: "LinkedIn", href: socials.find((s) => s.label === "LinkedIn")?.href ?? "" },
  { label: "Email", href: `mailto:${profile.email}` },
];

/** Walk up from a hit object to find which nav sign (if any) it belongs to. */
function navOf(o: THREE.Object3D | null): NavLabel | null {
  while (o) {
    if (o.userData?.nav) return o.userData.nav as NavLabel;
    o = o.parent;
  }
  return null;
}

function useSpringScale(target: number) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (!ref.current) return;
    const s = THREE.MathUtils.damp(ref.current.scale.x, target, 10, dt);
    ref.current.scale.setScalar(s);
  });
  return ref;
}

/** Chrome bracket rod between two points in rig space. */
function Rod({ from, to, r = 0.045, m }: { from: [number, number, number]; to: [number, number, number]; r?: number; m: Mats }) {
  const { position, quaternion, length } = useMemo(() => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const dir = b.clone().sub(a);
    const length = dir.length();
    const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return { position: a.add(b).multiplyScalar(0.5), quaternion, length };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from.join(), to.join()]);
  return (
    <mesh position={position} quaternion={quaternion} material={m.chrome}>
      <cylinderGeometry args={[r, r, length, 12]} />
    </mesh>
  );
}

/** Heavy pole clamp: thick band with a bolt block on the front. */
function Clamp({ y, m, double = false }: { y: number; m: Mats; double?: boolean }) {
  return (
    <group position={[0, y, 0]}>
      {(double ? [0.09, -0.09] : [0]).map((dy) => (
        <mesh key={dy} position={[0, dy, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.chrome}>
          <torusGeometry args={[POLE_R + 0.03, 0.055, 16, 64]} />
        </mesh>
      ))}
      <mesh position={[0, 0, 0]} material={m.darkChrome}>
        <cylinderGeometry args={[POLE_R + 0.012, POLE_R + 0.012, double ? 0.22 : 0.1, 64, 1, true]} />
      </mesh>
      {/* bolt block on the left, facing the camera */}
      <mesh position={[-POLE_R * 0.82, 0, POLE_R * 0.62]} rotation={[0, -0.92, 0]} material={m.chrome}>
        <boxGeometry args={[0.18, double ? 0.32 : 0.2, 0.12]} />
      </mesh>
    </group>
  );
}

/** Two googly eyes stuck on the pole. */
function Eyes() {
  return (
    <group position={[0.22, POLE.eyesY, POLE_R * 0.95]} rotation={[0, 0.45, 0]}>
      {[-0.085, 0.085].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh>
            <circleGeometry args={[0.078, 32]} />
            <meshStandardMaterial color="#222" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0, 0.003]}>
            <circleGeometry args={[0.064, 32]} />
            <meshStandardMaterial color="#f6f6f6" roughness={0.3} />
          </mesh>
          <mesh position={[0, -0.012, 0.006]}>
            <circleGeometry args={[0.03, 24]} />
            <meshStandardMaterial color="#111" roughness={0.3} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Pole({ m }: { m: Mats }) {
  return (
    <group>
      <mesh material={m.pole}>
        <cylinderGeometry args={[POLE_R, POLE_R, 20, 64]} />
      </mesh>
      {POLE.clamps.map(([y, dbl]) => (
        <Clamp key={y} y={y} double={dbl} m={m} />
      ))}
      {/* mounting plate behind the pole */}
      <mesh position={POLE.plate} material={m.plate}>
        <boxGeometry args={[1.9, 1.25, 0.06]} />
      </mesh>
      <Eyes />
    </group>
  );
}

/** Yellow name sign: alternates between labels with a scramble swap. → About */
function YellowSign({ m, labels, hovered }: { m: Mats; labels: string[]; hovered: boolean }) {
  const W = 3.0;
  const H = 0.62;
  const ref = useSpringScale(hovered ? 1.04 : 1);
  const time = useRef(0);
  const last = useRef("");

  const { rim, face, live, mat } = useMemo(() => {
    const live = liveCanvas(1536, 318);
    return {
      rim: slab(roundedRect(W + 0.08, H + 0.08, 0.1), 0.06, 0.025),
      face: faceGeometry(roundedRect(W, H, 0.08)),
      live,
      mat: signMaterial(live.tex, 0.72, 0.54),
    };
  }, []);

  const draw = (text: string) => {
    const c = live.ctx;
    c.fillStyle = "#ffdf0e";
    c.fillRect(0, 0, 1536, 318);
    c.lineWidth = 14;
    c.strokeStyle = "#0b0b0a";
    c.beginPath();
    c.roundRect(14, 14, 1508, 290, 34);
    c.stroke();
    c.fillStyle = "#0b0b0a";
    [96, 1440].forEach((x) => {
      c.beginPath();
      c.arc(x, 159, 22, 0, Math.PI * 2);
      c.fill();
    });
    condensedText(c, text, 768, 166, 196, 0.62, "#0b0b0a", 800);
    live.tex.needsUpdate = true;
  };

  useFrame((_, dt) => {
    time.current += dt;
    const s = signText(labels.map((l) => l.toUpperCase()), time.current, 47, 9);
    if (s !== last.current) {
      last.current = s;
      draw(s);
    }
  });

  return (
    <>
      <group position={YELLOW.pos} rotation={YELLOW.rot} scale={YELLOW.scale}>
        <group ref={ref} userData={{ nav: "About" }}>
          <mesh geometry={rim} material={m.chrome} />
          <mesh geometry={face} position={[0, 0, 0.065]} material={mat} />
          <mesh geometry={face} position={[0, 0, -0.065]} rotation={[0, Math.PI, 0]} material={m.yellow} />
        </group>
      </group>
      <Rod m={m} from={[0, YELLOW.pos[1] + 0.12, 0]} to={[YELLOW.pos[0] - 0.3, YELLOW.pos[1] + 0.05, YELLOW.pos[2] - 0.08]} />
    </>
  );
}

/** Blue arrow with a constantly scrolling "PROJECTS ARCHIVE /" band. → Projects */
function BlueArrow({ m, hovered }: { m: Mats; hovered: boolean }) {
  const W = 3.6;
  const H = 0.7;
  const REPEAT = 1.4;
  const ref = useSpringScale(hovered ? 1.04 : 1);

  const { rim, face, tex, tile, mat } = useMemo(() => {
    const FONT_SPEC = `400 120px ${FONT}`;
    const t = "PROJECTS ARCHIVE / ";
    const probe = document.createElement("canvas").getContext("2d")!;
    probe.font = FONT_SPEC;
    const cw = Math.ceil(probe.measureText(t).width); // one copy == one tile -> seamless wrap
    const ch = Math.round((cw * REPEAT * H) / W); // ~1.4 copies across the sign, like the reference
    const live = liveCanvas(cw, ch);
    const c = live.ctx;
    c.fillStyle = "#133afd";
    c.fillRect(0, 0, cw, ch);
    c.fillStyle = "#f7f5ef";
    c.font = FONT_SPEC;
    c.textBaseline = "middle";
    c.fillText(t, 0, ch / 2 + 6);
    live.tex.wrapS = THREE.RepeatWrapping;
    live.tex.repeat.x = REPEAT;
    live.tex.needsUpdate = true;
    return {
      rim: slab(arrowShape(W + 0.1, H + 0.1, 0.08), 0.1, 0.03),
      face: faceGeometry(arrowShape(W, H, 0.06)),
      tex: live.tex,
      tile: cw,
      mat: signMaterial(live.tex, 0.68, 0.48),
    };
  }, []);

  // reference: 100px/s at a 72px font -> scale to our 120px font
  const SPEED = (100 * 120) / 72;
  useFrame((_, dt) => {
    tex.offset.x = (tex.offset.x + (dt * SPEED) / tile) % 1;
  });

  return (
    <>
      <group position={BLUE.pos} rotation={BLUE.rot} scale={BLUE.scale}>
        <group ref={ref} userData={{ nav: "Projects" }}>
          <mesh geometry={rim} material={m.arrowRim} />
          <mesh geometry={face} position={[0, 0, 0.085]} material={mat} />
          <mesh geometry={face} position={[0, 0, -0.085]} rotation={[0, Math.PI, 0]}>
            <meshStandardMaterial color="#133afd" roughness={0.4} />
          </mesh>
        </group>
      </group>
      {/* bracket from the arrow's right end back into the pole */}
      <Rod m={m} from={[BLUE.pos[0] + 0.75, BLUE.pos[1] + 0.75 * Math.tan(BLUE.rot[2]), BLUE.pos[2] - 0.1]} to={[0, BLUE.pos[1] + 0.75 * Math.tan(BLUE.rot[2]), 0]} />
    </>
  );
}

/** Round white contact sign: label swap plus a band of marching arrows. → Contact */
function ContactSign({ m, hovered }: { m: Mats; hovered: boolean }) {
  const R = 1.55;
  const ref = useSpringScale(hovered ? 1.03 : 1);
  const time = useRef(0);

  const { live, mat } = useMemo(() => {
    const live = liveCanvas(1024, 1024);
    return { live, mat: signMaterial(live.tex, 0.86, 0.5) };
  }, []);

  useFrame((_, dt) => {
    time.current += dt;
    const t = time.current;
    const c = live.ctx;
    c.fillStyle = "#ffffff";
    c.fillRect(0, 0, 1024, 1024);
    // centred left of middle: the pole hides the right third of the disc
    condensedText(c, signText(["CONTACT", "SAY HELLO"], t, 53, 21), 512, 360, 160, 0.74, "#0047bd", 700);
    c.fillStyle = "#0047bd";
    for (let x = -560 - ((118 * t) % 560); x < 1584; x += 560) {
      c.beginPath();
      c.moveTo(x, 664);
      c.lineTo(x + 160, 552);
      c.lineTo(x + 160, 628);
      c.lineTo(x + 530, 628);
      c.lineTo(x + 530, 700);
      c.lineTo(x + 160, 700);
      c.lineTo(x + 160, 776);
      c.closePath();
      c.fill();
    }
    live.tex.needsUpdate = true;
  });

  return (
    <group position={CONTACT.pos} rotation={CONTACT.rot} scale={CONTACT.scale}>
      <group ref={ref} userData={{ nav: "Contact" }}>
        <mesh material={m.chrome}>
          <torusGeometry args={[R, 0.09, 24, 96]} />
        </mesh>
        <mesh position={[0, 0, -0.08]} rotation={[Math.PI / 2, 0, 0]} material={m.mirror}>
          <cylinderGeometry args={[R + 0.04, R * 0.96, 0.16, 96]} />
        </mesh>
        <mesh position={[0, 0, 0.012]} material={mat}>
          <circleGeometry args={[R, 96]} />
        </mesh>
      </group>
    </group>
  );
}

/* traffic light: red -> yellow -> green, 1.2s each, pulsing glow */
const LAMPS = ["#ff2b1f", "#ffd21f", "#12d7a8"];
const LAMP_CYCLE = 3.6;
const LAMP_Y = [1.15, 0, -1.15];
/** Pole axis in the traffic light's local space (x, z). */
const LIGHT_POLE = (() => {
  const v = new THREE.Vector3(-LIGHT.pos[0], 0, -LIGHT.pos[2]).applyAxisAngle(new THREE.Vector3(0, 1, 0), -LIGHT.rot[1]);
  return [v.x / LIGHT.scale, v.z / LIGHT.scale] as const;
})();

/** White glyph shown on each lamp: Behance, LinkedIn, email. */
function lampGlyph(kind: LinkLabel) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff";
  g.strokeStyle = "#ffffff";
  g.textAlign = "center";
  g.textBaseline = "middle";
  if (kind === "Behance") {
    g.font = `800 120px ${FONT}`;
    g.fillText("Bē", 128, 136);
  } else if (kind === "LinkedIn") {
    g.font = `800 132px ${FONT}`;
    g.fillText("in", 128, 132);
  } else {
    g.lineWidth = 14;
    g.lineJoin = "round";
    g.strokeRect(58, 78, 140, 100);
    g.beginPath();
    g.moveTo(62, 84);
    g.lineTo(128, 138);
    g.lineTo(194, 84);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function TrafficLight({ m, hovered }: { m: Mats; hovered: NavLabel | null }) {
  const box = useMemo(() => slab(roundedRect(1.15, 1.08, 0.14), 0.95, 0.06), []);
  // curved pipe from under the light back into the pole
  const arm = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -1.7, -0.1),
      new THREE.Vector3(0, -2.05, -0.1),
      new THREE.Vector3(-0.4, -2.3, -0.35),
      new THREE.Vector3(LIGHT_POLE[0], -2.32, LIGHT_POLE[1]),
    ]);
    return new THREE.TubeGeometry(curve, 48, 0.075, 16, false);
  }, []);
  const idle = useMemo(() => new THREE.Color("#050505"), []);
  const colors = useMemo(() => LAMPS.map((c) => new THREE.Color(c)), []);
  const lenses = useMemo(
    () =>
      LAMPS.map(
        () =>
          new THREE.MeshStandardMaterial({
            color: "#050505",
            emissive: "#050505",
            emissiveIntensity: 0.05,
            roughness: 0.08,
            metalness: 0.2,
            toneMapped: false,
          })
      ),
    []
  );
  const glyphs = useMemo(
    () =>
      LAMP_LINKS.map(
        (l) => new THREE.MeshBasicMaterial({ map: lampGlyph(l.label), transparent: true, depthWrite: false, toneMapped: false })
      ),
    []
  );
  const glow = useRef<THREE.PointLight>(null);
  const clock = useRef(0);
  const hoverIdx = LAMP_LINKS.findIndex((l) => l.label === hovered);

  useFrame((_, dt) => {
    clock.current = (clock.current + dt) % LAMP_CYCLE;
    const seg = LAMP_CYCLE / LAMPS.length;
    // hovering a lamp lights it; otherwise the normal red -> yellow -> green cycle
    const on = hoverIdx >= 0 ? hoverIdx : Math.floor(clock.current / seg);
    const pulse = hoverIdx >= 0 ? 1 : 0.74 + 0.26 * Math.sin(((clock.current % seg) / seg) * Math.PI);
    lenses.forEach((mat, i) => {
      const lit = i === on;
      mat.color.copy(lit ? colors[i] : idle);
      mat.emissive.copy(lit ? colors[i] : idle);
      mat.emissiveIntensity = lit ? 1.15 * pulse : 0.05;
      // dark icon on a lit lamp, white icon on a dark lamp
      glyphs[i].color.set(lit ? "#111111" : "#ffffff");
    });
    if (glow.current) {
      glow.current.position.set(0, LAMP_Y[on], 0.95);
      glow.current.color.copy(colors[on]);
      glow.current.intensity = 3 * pulse;
    }
  });

  return (
    <group position={LIGHT.pos} rotation={LIGHT.rot} scale={LIGHT.scale}>
      {LAMP_Y.map((y, i) => (
        <group key={y} position={[0, y, 0]} userData={{ nav: LAMP_LINKS[i].label }}>
          <mesh geometry={box} material={m.yellow} />
          <mesh position={[0, 0, 0.49]} material={m.blackGloss}>
            <circleGeometry args={[0.49, 48]} />
          </mesh>
          <mesh position={[0, 0, 0.5]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.62, 1]} material={lenses[i]}>
            <sphereGeometry args={[0.43, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2]} />
          </mesh>
          <mesh position={[0, 0, 0.78]} material={glyphs[i]}>
            <circleGeometry args={[0.3, 32]} />
          </mesh>
          {/* deep glossy visor wrapping the top and right of the lens */}
          <mesh position={[0, 0, 0.73]} rotation={[Math.PI / 2, 0, 0]} material={m.blackGloss}>
            <cylinderGeometry args={[0.47, 0.47, 0.5, 48, 1, true, -Math.PI * 0.15, Math.PI * 1.55]} />
          </mesh>
        </group>
      ))}
      <pointLight ref={glow} distance={2.6} decay={2} />
      <mesh geometry={arm} material={m.chrome} />
      {[0.6, -0.6].map((y) => (
        <Rod key={y} m={m} r={0.05} from={[-0.3, y, -0.3]} to={[LIGHT_POLE[0], y, LIGHT_POLE[1]]} />
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* stickers                                                            */
/* ------------------------------------------------------------------ */

type Decal = { id: number; geometry: THREE.BufferGeometry; texture: THREE.Texture; order: number };

/** Drop triangles that face more than 60° away from the sticker's normal. */
function keepFacing(g: THREE.BufferGeometry, normal: THREE.Vector3) {
  const pos = g.getAttribute("position");
  const nor = g.getAttribute("normal");
  const uv = g.getAttribute("uv");
  if (!nor || pos.count < 3) return g;
  const p: number[] = [];
  const n: number[] = [];
  const u: number[] = [];
  const acc = new THREE.Vector3();
  const min = Math.cos(Math.PI / 3);
  for (let i = 0; i < pos.count; i += 3) {
    acc.set(0, 0, 0);
    for (let j = i; j < i + 3; j++) acc.x += nor.getX(j), acc.y += nor.getY(j), acc.z += nor.getZ(j);
    if (acc.normalize().dot(normal) < min) continue;
    for (let j = i; j < i + 3; j++) {
      p.push(pos.getX(j), pos.getY(j), pos.getZ(j));
      n.push(nor.getX(j), nor.getY(j), nor.getZ(j));
      u.push(uv.getX(j), uv.getY(j));
    }
  }
  if (p.length === pos.count * 3) return g;
  g.dispose();
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3));
  out.setAttribute("uv", new THREE.Float32BufferAttribute(u, 2));
  return out;
}

function StickerDecal({ decal }: { decal: Decal }) {
  useEffect(() => () => decal.geometry.dispose(), [decal.geometry]);
  return (
    <mesh geometry={decal.geometry} renderOrder={decal.order} raycast={() => null}>
      <meshBasicMaterial
        map={decal.texture}
        transparent
        alphaTest={0.08}
        depthWrite={false}
        polygonOffset
        polygonOffsetFactor={-4 - (decal.order % 32)}
        side={THREE.DoubleSide}
        toneMapped={false}
      />
    </mesh>
  );
}

/* ------------------------------------------------------------------ */
/* rig                                                                 */
/* ------------------------------------------------------------------ */

function Env() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    return () => {
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
}


function Rig({ labels }: { labels: string[] }) {
  const { navigate, ready, busy } = useTransition();
  const interactive = ready && !busy;
  const m = useMaterials();
  const group = useRef<THREE.Group>(null);
  const { viewport, gl, camera, events } = useThree();
  const shake = useRef({ amount: 0, t: 0 });
  const intro = useRef(0);
  const [hover, setHover] = useState<NavLabel | null>(null);
  const hoverState = useRef<{ label: NavLabel | null; sticker: boolean }>({ label: null, sticker: false });
  const leaveFrame = useRef(0);

  /* stickers */
  const stickers = useMemo(() => {
    return createStickers().map((art) => {
      const texture = new THREE.CanvasTexture(art.canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 8;
      return { ...art, texture };
    });
  }, []);
  type Sticker = StickerArt & { texture: THREE.Texture };
  const queue = useRef<Sticker[]>([]);
  const upNext = useRef<Sticker | null>(null);
  const lastUrl = useRef<string | null>(null);
  const order = useRef(0);
  const [decals, setDecals] = useState<Decal[]>([]);

  const peek = () => {
    if (upNext.current) return upNext.current;
    if (queue.current.length === 0) queue.current = shuffle(stickers, lastUrl.current);
    upNext.current = queue.current.shift() ?? null;
    return upNext.current;
  };

  const applyHover = (label: NavLabel | null, sticker: boolean) => {
    cancelAnimationFrame(leaveFrame.current);
    const h = hoverState.current;
    if (h.label === label && h.sticker === sticker) return;
    h.label = label;
    h.sticker = sticker;
    setHover(label);
    document.body.style.cursor = label || sticker ? "pointer" : "";
    emitCursor(label);
    emitStickerPreview(sticker ? peek()?.url ?? null : null);
  };

  // Not interactive (loading / transitioning): clear hover state.
  useEffect(() => {
    if (!interactive) applyHover(null, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interactive]);

  useEffect(
    () => () => {
      document.body.style.cursor = "";
      emitCursor(null);
      emitStickerPreview(null);
    },
    []
  );

  useEffect(() => {
    const el = gl.domElement;
    const leave = () => applyHover(null, false);
    el.addEventListener("pointerleave", leave);
    return () => el.removeEventListener("pointerleave", leave);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl]);

  /* pointer events on the model */
  const onMove = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (!interactive) return;
    const label = navOf(e.object);
    applyHover(label, !label);
  };
  const onOut = () => {
    // defer: moving between two meshes fires out + move in the same event
    cancelAnimationFrame(leaveFrame.current);
    leaveFrame.current = requestAnimationFrame(() => applyHover(null, false));
  };

  const placeSticker = (e: ThreeEvent<MouseEvent>) => {
    const mesh = e.object as THREE.Mesh;
    const g = group.current;
    if (!(mesh as THREE.Mesh).isMesh || !e.face || !g) return;
    const art = peek();
    if (!art) return;
    upNext.current = null;
    lastUrl.current = art.url;

    const normal = e.face.normal.clone().transformDirection(mesh.matrixWorld).normalize();
    const point = e.point.clone();
    const aim = new THREE.Object3D();
    aim.position.copy(point);
    aim.lookAt(point.clone().add(normal));
    const spin = (Math.random() - 0.5) * 2 * art.maxRotation;
    const orient = new THREE.Euler(aim.rotation.x, aim.rotation.y, aim.rotation.z + spin);
    const fit = g.scale.x;
    const size = 0.62 * art.scale * fit;

    let geometry: THREE.BufferGeometry = new DecalGeometry(mesh, point, orient, new THREE.Vector3(size, size, size * 0.8));
    geometry = keepFacing(geometry, normal);
    if (geometry.getAttribute("position").count === 0) {
      geometry.dispose();
      return;
    }
    // world -> rig space, so the sticker turns with the pole
    geometry.applyMatrix4(g.matrixWorld.clone().invert());
    const decal: Decal = { id: ++order.current, geometry, texture: art.texture, order: order.current };
    setDecals((d) => [...d, decal].slice(-32));
    shake.current.amount = 1;
    navigator.vibrate?.(12);
    if (hoverState.current.sticker) emitStickerPreview(peek()?.url ?? null);
  };

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (!interactive || e.delta > 6) return;
    const label = navOf(e.object);
    if (label) {
      applyHover(null, false);
      const link = LAMP_LINKS.find((l) => l.label === label);
      if (link) {
        if (link.href.startsWith("mailto:")) window.location.href = link.href;
        else window.open(link.href, "_blank", "noopener,noreferrer");
      } else {
        navigate(NAV[label as PageLabel]);
      }
      return;
    }
    placeSticker(e);
  };

  // fit the composition to narrow screens
  const fit = THREE.MathUtils.clamp(viewport.width / 6.4, 0.52, 1);

  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    // static composition: only a short rise-in on load, no rotation
    const prev = intro.current;
    intro.current = THREE.MathUtils.damp(intro.current, ready ? 1 : 0, 2.2, dt);
    g.position.y = -(1 - intro.current) * 3;
    if (interactive && Math.abs(intro.current - prev) > 1e-4) events.update?.();

    // sticker-impact shake
    let sx = 0;
    let sy = 0;
    const sh = shake.current;
    if (sh.amount > 1e-4) {
      const step = Math.min(dt, 1 / 30);
      sh.t += 52 * step;
      sx = Math.sin(1.6 * sh.t) * sh.amount * 0.07;
      sy = Math.cos(2.1 * sh.t) * sh.amount * 0.07 * 0.35;
      sh.amount *= Math.exp(-14 * step);
    }
    camera.position.set(CAMERA.pos[0] + sx, CAMERA.pos[1] + sy, CAMERA.pos[2]);
    camera.lookAt(CAMERA.look[0], CAMERA.look[1], CAMERA.look[2]);
  });

  return (
    <group
      ref={group}
      scale={fit}
      onPointerMove={onMove}
      onPointerOut={onOut}
      onClick={onClick}
    >
      <Pole m={m} />
      <YellowSign m={m} labels={labels} hovered={hover === "About"} />
      <ContactSign m={m} hovered={hover === "Contact"} />
      <TrafficLight m={m} hovered={hover} />
      <BlueArrow m={m} hovered={hover === "Projects"} />
      {decals.map((dc) => (
        <StickerDecal key={dc.id} decal={dc} />
      ))}
    </group>
  );
}

export default function SignScene({ labels }: { labels: string[] }) {
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: CAMERA.pos, fov: CAMERA.fov }}
      gl={{ antialias: true, alpha: true, toneMapping: THREE.NoToneMapping, preserveDrawingBuffer: true }}
    >
      <Env />
      <ambientLight intensity={0.35} />
      <directionalLight position={[4, 6, 8]} intensity={1.6} />
      <directionalLight position={[-6, -2, 4]} intensity={0.5} />
      <Rig labels={labels} />
    </Canvas>
  );
}
