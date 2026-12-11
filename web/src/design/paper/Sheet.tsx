import type { ReactNode } from "react";
import { Guilloche } from "./Guilloche";
import "./sheet.css";

type Props = {
  /** Seeds the linework, so each sheet keeps its own pattern. */
  seed: string;
  /** The small printed line across the top: a title on the left, a number on the right. */
  top?: [ReactNode, ReactNode?];
  /** Big faint Ethiopic text behind everything, usually an area's name. */
  watermark?: string;
  /** Where the rosette sits in a 360-wide sheet of the given height. */
  rosette?: { x: number; y: number; radius?: number };
  /** The drawing's height in a 360-wide sheet; the paper itself grows with its content. */
  height?: number;
  /** Bands of linework, as fractions of the height. */
  bands?: number[];
  className?: string;
  label?: string;
  as?: "section" | "div" | "article" | "header";
  children: ReactNode;
};

/**
 * A sheet of passport paper: cream in both themes, banknote linework, a
 * stitched fold down the left, an optional watermark and a printed top line.
 * The café visa page, the holder page and the café slips are all one of these.
 */
export function Sheet({ seed, top, watermark, rosette, height = 236, bands, className, label, as: Tag = "section", children }: Props) {
  return (
    <Tag className={className ? `sheet paper ${className}` : "sheet paper"} aria-label={label}>
      <Guilloche seed={seed} width={360} height={height} rosette={rosette} bands={bands} />
      {watermark ? (
        <span className="sheet__watermark" aria-hidden="true" lang="am">
          {watermark}
        </span>
      ) : null}
      {top ? (
        <div className="sheet__top mono" aria-hidden="true">
          <span>{top[0]}</span>
          {top[1] !== undefined ? <span>{top[1]}</span> : null}
        </div>
      ) : null}
      {children}
    </Tag>
  );
}
