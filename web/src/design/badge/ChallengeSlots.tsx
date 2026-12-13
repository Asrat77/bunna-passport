import { LEVEL_METAL } from "@/design/seal/levels";
import { Icon } from "@/ui/Icon";
import { phStamp } from "@/ui/icons";
import "./challengeSlots.css";

type Props = {
  filled: number;
  total: number;
  /** What a slot is, read out for screen readers. */
  doneLabel: string;
  emptyLabel: string;
  size?: "small" | "large";
};

/**
 * A challenge's stamp slots, like the blank boxes on a visa page: struck in
 * gold as they fill, dashed while they wait.
 */
export function ChallengeSlots({ filled, total, doneLabel, emptyLabel, size = "large" }: Props) {
  const gold = LEVEL_METAL.gold;
  return (
    <ol
      className={`challenge-slots challenge-slots--${size}`}
      style={{ ["--slot-face" as string]: gold.face, ["--slot-light" as string]: gold.light, ["--slot-deep" as string]: gold.dark }}
    >
      {Array.from({ length: total }, (_, i) => {
        const done = i < filled;
        return (
          <li key={i} className={done ? "challenge-slots__slot challenge-slots__slot--done" : "challenge-slots__slot"}>
            <Icon path={phStamp} size={size === "large" ? 20 : 14} />
            <span className="visually-hidden">{done ? doneLabel : emptyLabel}</span>
          </li>
        );
      })}
    </ol>
  );
}
