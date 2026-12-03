// Die-cut stickers drawn on a canvas, so no image files are needed.
// Each becomes a decal texture in the 3D scene and a cursor preview image.

export type StickerArt = {
  url: string; // data URL for the cursor preview
  canvas: HTMLCanvasElement;
  scale: number;
  maxRotation: number; // radians
};

const FONT = '"helvetica-neue-lt-pro", "Helvetica Neue", Helvetica, Arial, sans-serif';
const S = 256;

function make(draw: (c: CanvasRenderingContext2D) => void, scale = 1, maxRotDeg = 60): StickerArt {
  const canvas = document.createElement("canvas");
  canvas.width = S;
  canvas.height = S;
  const c = canvas.getContext("2d")!;
  c.textAlign = "center";
  c.textBaseline = "middle";
  draw(c);
  return { url: canvas.toDataURL("image/png"), canvas, scale, maxRotation: (maxRotDeg * Math.PI) / 180 };
}

/** Fill a path twice: thick white die-cut border, then the colour. */
function dieCut(c: CanvasRenderingContext2D, path: () => void, fill: string, border = 14) {
  c.save();
  c.shadowColor = "rgba(0,0,0,0.18)";
  c.shadowBlur = 6;
  c.shadowOffsetY = 2;
  path();
  c.lineJoin = "round";
  c.lineWidth = border * 2;
  c.strokeStyle = "#ffffff";
  c.stroke();
  c.fillStyle = "#ffffff";
  c.fill();
  c.restore();
  path();
  c.fillStyle = fill;
  c.fill();
}

function text(c: CanvasRenderingContext2D, t: string, x: number, y: number, size: number, color: string, weight = 800, squeeze = 1) {
  c.save();
  c.fillStyle = color;
  c.font = `${weight} ${size}px ${FONT}`;
  c.translate(x, y);
  c.scale(squeeze, 1);
  c.fillText(t, 0, 0);
  c.restore();
}

export function createStickers(): StickerArt[] {
  const circle = (c: CanvasRenderingContext2D, r: number) => () => {
    c.beginPath();
    c.arc(S / 2, S / 2, r, 0, Math.PI * 2);
  };
  const rounded = (c: CanvasRenderingContext2D, w: number, h: number, r: number) => () => {
    c.beginPath();
    c.roundRect((S - w) / 2, (S - h) / 2, w, h, r);
  };

  return [
    // yellow name badge
    make((c) => {
      dieCut(c, circle(c, 100), "#ffdf0e");
      text(c, "FAWAZ", S / 2, S / 2 - 10, 58, "#0b0b0a", 800, 0.82);
      text(c, "©2026", S / 2, S / 2 + 38, 24, "#0b0b0a", 600);
    }),
    // blue UI/UX tag
    make((c) => {
      dieCut(c, rounded(c, 210, 120, 24), "#133afd");
      text(c, "UI/UX", S / 2, S / 2 + 4, 76, "#f7f5ef", 800, 0.86);
    }, 1.05),
    // black hello
    make((c) => {
      dieCut(c, circle(c, 96), "#0b0b0a");
      text(c, "HELLO!", S / 2, S / 2 + 2, 50, "#ffffff", 800, 0.9);
    }),
    // red starburst
    make((c) => {
      dieCut(
        c,
        () => {
          c.beginPath();
          const n = 14;
          for (let i = 0; i <= n * 2; i++) {
            const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
            const r = i % 2 ? 78 : 104;
            c.lineTo(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r);
          }
          c.closePath();
        },
        "#ff2b1f",
        12
      );
      text(c, "NEW", S / 2, S / 2 + 3, 58, "#ffffff", 800, 0.9);
    }, 0.95, 30),
    // green figma pill
    make((c) => {
      dieCut(c, rounded(c, 216, 92, 46), "#12d7a8");
      text(c, "FIGMA", S / 2, S / 2 + 3, 56, "#0b0b0a", 800, 0.84);
    }, 1.05, 25),
    // white design square
    make((c) => {
      dieCut(c, rounded(c, 170, 170, 28), "#f7f5ef");
      c.lineWidth = 8;
      c.strokeStyle = "#0047bd";
      rounded(c, 140, 140, 18)();
      c.stroke();
      text(c, "★", S / 2, S / 2 - 30, 44, "#0047bd", 400);
      text(c, "DESIGN", S / 2, S / 2 + 22, 40, "#0047bd", 800, 0.84);
    }, 0.9),
  ];
}

/** Fisher–Yates shuffle that avoids repeating `last` first. */
export function shuffle<T extends { url: string }>(list: T[], last: string | null) {
  const r = [...list];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  if (r.length > 1 && r[0].url === last) {
    const j = 1 + Math.floor(Math.random() * (r.length - 1));
    [r[0], r[j]] = [r[j], r[0]];
  }
  return r;
}
