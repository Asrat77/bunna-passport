import { useEffect, useRef } from "react";
import { INKS, backdrop } from "@/design/dither/backdrop";

/** One block of the art is this many CSS pixels, like the Explore header's. */
const BLOCK = 4;

/**
 * The Explore header's pixel art carried down behind the dock screens: a
 * clay ridge rising from the bottom and specks in the dark (docs/DESIGN.md
 * §2.2.1). Fixed to the screen, so the paper slips scroll over it. Shown on
 * Mocha (always on Explore, on the other tabs in the dark theme).
 */
export function DitherBackdrop() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;

    let drawn = "";
    const draw = () => {
      const width = Math.ceil(window.innerWidth / BLOCK);
      const height = Math.ceil(window.innerHeight / BLOCK);
      // Telegram nudges the viewport as its chrome moves; only a real change redraws.
      const size = `${width}x${height}`;
      if (size === drawn || width === 0 || height === 0) return;
      drawn = size;

      const art = backdrop(width, height, 7);
      const image = context.createImageData(width, height);
      art.inks.forEach((ink, i) => {
        const rgb = INKS[ink];
        if (!rgb) return;
        image.data.set([rgb[0], rgb[1], rgb[2], 255], i * 4);
      });
      element.width = width;
      element.height = height;
      context.putImageData(image, 0, 0);
    };

    draw();
    let frame = 0;
    const onResize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    };
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return <canvas ref={canvas} className="dither-backdrop" aria-hidden="true" />;
}
