import { ENDPAPER_HEIGHT, ENDPAPER_WIDTH, endpaper } from "./endpaper";
import "./endpaper.css";

const LINES = endpaper();

/**
 * The ground the paper sits on in Mocha and the dark theme: near-black with
 * a passport endpaper's linework engraved faintly into it (docs/DESIGN.md
 * §2.2.1). Fixed to the screen, so the sheets and slips scroll over it.
 */
export function Endpaper() {
  return (
    <svg className="endpaper" viewBox={`0 0 ${ENDPAPER_WIDTH} ${ENDPAPER_HEIGHT}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <path d={LINES.waves} />
      <path d={LINES.rosette} className="endpaper__rosette" />
    </svg>
  );
}
