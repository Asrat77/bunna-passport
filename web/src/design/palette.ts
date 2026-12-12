/**
 * The few token values JavaScript needs as literals: Telegram's chrome and
 * buttons take hex colours, not CSS variables. Keep in step with
 * styles/tokens.css, which mirrors mobile/src/design/tokens.ts.
 */
export type ColorScheme = "light" | "dark";

type Hex = `#${string}`;

/** `link` is the clay a text-only button is drawn in, such as "Share card". */
type Chrome = { surface: Hex; action: Hex; onAction: Hex; link: Hex };

/** Dark is Mocha's neutrals, so it matches the Mocha screens below. */
export const palette: Record<ColorScheme, Chrome> = {
  light: { surface: "#F6F0E6", action: "#872F1D", onAction: "#FFF8ED", link: "#872F1D" },
  dark: { surface: "#0B0A09", action: "#F7F3EF", onAction: "#0B0A09", link: "#E39A7D" },
};

/** Mocha screens (Explore, the ceremony) in either phone theme. */
export const mochaPalette: Chrome = palette.dark;

/**
 * Telegram chrome on Mocha screens: Explore's header is paper cream, running
 * into its dither; the ceremony's is Mocha, over the dark-sky ridge.
 */
export const mochaChrome = { header: "#F7F0E4", nightHeader: mochaPalette.surface, background: mochaPalette.surface } as const satisfies Record<string, Hex>;
