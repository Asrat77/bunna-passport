import { fnv1a, mulberry32 } from "@/design/hash";

/** The drawing's size: a phone screen, scaled to cover whatever screen it's on. */
export const ENDPAPER_WIDTH = 390;
export const ENDPAPER_HEIGHT = 844;

/**
 * The linework engraved into a passport's endpaper: bands of fine waves down
 * the whole screen and one large rosette cut off by the bottom right edge.
 * The same banknote drawing as the paper sheets, so the ground echoes the
 * cards instead of competing with them. Seeded, so it never changes.
 */
export function endpaper(seed = "endpaper"): { waves: string; rosette: string } {
  const rnd = mulberry32(fnv1a(seed));
  const f = (n: number) => n.toFixed(1);

  let waves = "";
  for (let band = 0; band < 7; band++) {
    const base = 40 + band * 125 + rnd() * 20;
    const amp = 6 + rnd() * 6;
    const freq = 0.012 + rnd() * 0.01;
    const drift = 0.9 + rnd() * 0.8;
    for (let line = 0; line < 11; line++) {
      let d = "";
      for (let x = -6; x <= ENDPAPER_WIDTH + 6; x += 6) {
        const y = base + line * 3.2 + Math.sin(x * freq + line * drift * 0.3) * amp + Math.sin(x * freq * 2.7 + line * drift * 0.6) * amp * 0.3;
        d += `${d ? "L" : "M"}${f(x)} ${f(y)}`;
      }
      waves += d;
    }
  }

  // A hypotrochoid, like the sheets' rosette but large enough to run off the screen.
  const cx = ENDPAPER_WIDTH + 10;
  const cy = ENDPAPER_HEIGHT - 120;
  const R = 190;
  const r = R / 7;
  const d = R * 0.45;
  const turns = 7;
  const steps = 1400;
  let rosette = "";
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2 * turns;
    const x = cx + (R - r) * Math.cos(a) + d * Math.cos(((R - r) / r) * a);
    const y = cy + (R - r) * Math.sin(a) - d * Math.sin(((R - r) / r) * a);
    rosette += `${i ? "L" : "M"}${f(x)} ${f(y)}`;
  }

  return { waves, rosette };
}
