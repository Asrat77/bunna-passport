import { mulberry32 } from "@/design/hash";

/**
 * The Explore header's dither, carried down the screen (docs/DESIGN.md
 * §2.2.1): the same clay inks, a ragged ridge rising from the bottom of
 * the screen, and the header's loose specks scattered through the dark in
 * between. Drawn in blocks, not pixels, and scaled up with nearest neighbour.
 */

type Rgb = readonly [number, number, number];

/**
 * The header's inks, darkest first. Index 0 is "no ink": Mocha shows through.
 * Peach and white stay in the header; the ridge tops out at clay.
 */
export const INKS: readonly (Rgb | null)[] = [null, [92, 41, 28], [169, 80, 57], [194, 106, 82]];

export type Backdrop = { width: number; height: number; inks: Uint8Array };

/**
 * How far up the screen the ridge reaches, as a share of the height. Only the
 * deep clay band reaches where text can sit (muted text keeps 4.5:1 on it);
 * the brighter bands stay low, mostly under the dock.
 */
const RIDGE_TOP = 0.44;
/** Specks in the dark, per block: the header has about one in two hundred. */
const SPECK_RATE = 0.0045;

/**
 * Which ink every block takes, row by row. Deterministic for a seed, so the
 * art doesn't shimmer when the screen is drawn again.
 */
export function backdrop(width: number, height: number, seed = 1): Backdrop {
  const random = mulberry32(seed);
  const inks = new Uint8Array(width * height);

  // Like the header, the ridge is a stack of bands (deep clay, clay, light
  // clay), each with its own slow wave, so their edges drift apart. The top
  // one rises to the right, the mirror of the header's band falling.
  const bands = [0, 0.56, 0.8].map((offset) => {
    const phase = random() * Math.PI * 2;
    const line = new Float32Array(width);
    for (let x = 0; x < width; x++) {
      const u = x / Math.max(width - 1, 1);
      const wave = Math.sin(u * Math.PI * 1.4 + phase) * 0.03;
      line[x] = height * (1 - RIDGE_TOP * (0.6 + 0.4 * u) * (1 - offset) + wave);
    }
    return line;
  });
  // Each band's edge breaks up into scattered blocks over this many rows.
  const ragged = Math.max(3, height * 0.035);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      let ink = 0;
      bands.forEach((line, k) => {
        const into = (y - line[x]) / ragged;
        // Inside the band for sure past its edge; a thinning scatter above it.
        if (into > 1 || (into > -1.5 && random() < (into + 1.5) / 2.5)) ink = k + 1;
      });
      if (ink === 0 && random() < SPECK_RATE) {
        // Specks thin out towards the top, where the screen's own art is.
        if (random() < y / height) ink = random() < 0.85 ? 1 : 2;
      }
      inks[i] = ink;
    }
  }
  return { width, height, inks };
}
