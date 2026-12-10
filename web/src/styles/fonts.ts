/*
 * Self-hosted fonts (handoff, Type). Fontsource ships each family split by
 * unicode-range, so a page only downloads the Ethiopic files when Amharic is
 * actually on screen. Geist takes only its Latin subsets: the app is in
 * English and Amharic, and every other subset's font-face rule made the
 * stylesheet bigger for text that never shows.
 */
import "@fontsource/geist/latin-400.css";
import "@fontsource/geist/latin-ext-400.css";
import "@fontsource/geist/latin-500.css";
import "@fontsource/geist/latin-ext-500.css";
import "@fontsource/geist/latin-600.css";
import "@fontsource/geist/latin-ext-600.css";
import "@fontsource/geist/latin-700.css";
import "@fontsource/geist/latin-ext-700.css";
import "@fontsource/geist-mono/latin-400.css";
import "@fontsource/geist-mono/latin-ext-400.css";
import "@fontsource/geist-mono/latin-500.css";
import "@fontsource/geist-mono/latin-ext-500.css";
import "@fontsource/noto-sans-ethiopic/ethiopic-400.css";
import "@fontsource/noto-sans-ethiopic/ethiopic-500.css";
import "@fontsource/noto-sans-ethiopic/ethiopic-700.css";
import "@fontsource/noto-serif-ethiopic/ethiopic-600.css";
import "@fontsource/noto-serif-ethiopic/ethiopic-700.css";
