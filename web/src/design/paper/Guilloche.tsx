import { fnv1a, mulberry32 } from "@/design/hash";
import "./sheet.css";

type Props = {
  /** Makes each sheet its own pattern, the same every time it's drawn. */
  seed: string;
  width: number;
  height: number;
  /** Where the rosette sits, usually behind a stamp. None when left out. */
  rosette?: { x: number; y: number; radius?: number };
  /** Bands of waves, top to bottom, as fractions of the height. */
  bands?: number[];
  className?: string;
};

/**
 * Banknote linework: bands of fine waves across a sheet and a rosette behind
 * its stamp, seeded so every sheet is its own but never changes. Drawn as a
 * few long paths, so it costs next to nothing.
 */
export function Guilloche({ seed, width, height, rosette, bands = [0.18, 0.68], className = "sheet__pattern" }: Props) {
  const rnd = mulberry32(fnv1a(`visa:${seed}`));
  const r = (a: number, b: number) => a + (b - a) * rnd();
  const f = (n: number) => n.toFixed(1);

  let waves = "";
  for (const at of bands) {
    const base = height * at + r(-6, 6);
    const amp = r(5, 9);
    const freq = r(0.022, 0.034);
    const drift = r(0.9, 1.6);
    for (let line = 0; line < 9; line++) {
      const phase = line * drift * 0.35;
      let d = "";
      for (let x = -4; x <= width + 4; x += 6) {
        const y = base + line * 2.6 + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 2.7 + phase * 1.9) * amp * 0.25;
        d += `${d ? "L" : "M"}${f(x)} ${f(y)}`;
      }
      waves += d;
    }
  }

  // A hypotrochoid rosette.
  let flower = "";
  if (rosette) {
    const R = rosette.radius ?? r(46, 52);
    const rr = R / Math.round(r(5, 8));
    const d = R * r(0.38, 0.5);
    const turns = Math.round(R / rr);
    const steps = 720;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2 * turns;
      const x = rosette.x + (R - rr) * Math.cos(a) + d * Math.cos(((R - rr) / rr) * a);
      const y = rosette.y + (R - rr) * Math.sin(a) - d * Math.sin(((R - rr) / rr) * a);
      flower += `${i ? "L" : "M"}${f(x)} ${f(y)}`;
    }
  }

  return (
    <svg className={className} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <path d={waves} />
      {flower ? <path d={flower} className="sheet__rosette" /> : null}
    </svg>
  );
}
