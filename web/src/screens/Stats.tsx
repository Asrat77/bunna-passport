import { useState } from "react";
import { useI18n } from "@/i18n/context";
import { Dock } from "@/ui/Dock";
import { BoardsSection } from "./stats/BoardsSection";
import { CitySection } from "./stats/CitySection";
import { FriendsSection } from "./stats/FriendsSection";
import { nextSection, rememberSection, type Section } from "./stats/nextSection";
import { YouSection } from "./stats/YouSection";
import "./stats/stats.css";

const SECTIONS: { section: Section; label: "stats.boards" | "stats.friends" | "stats.you" | "stats.city" }[] = [
  { section: "boards", label: "stats.boards" },
  { section: "friends", label: "stats.friends" },
  { section: "you", label: "stats.you" },
  { section: "city", label: "stats.city" },
];

/**
 * The Stats tab: this week's boards, your friends' visits, your own numbers,
 * and the city's, picked from a switch at the top.
 */
export function Stats() {
  const { t } = useI18n();
  const [section, setSection] = useState<Section>(nextSection);
  const pick = (next: Section) => {
    rememberSection(next);
    setSection(next);
  };

  return (
    <main className="screen screen--with-dock stats">
      <div className="stats-switch" role="tablist" aria-label={t("stats.sections")}>
        {SECTIONS.map(({ section: value, label }) => (
          <button
            key={value}
            type="button"
            role="tab"
            id={`stats-tab-${value}`}
            aria-selected={section === value}
            aria-controls="stats-panel"
            onClick={() => pick(value)}
          >
            {t(label)}
          </button>
        ))}
      </div>

      <div className="stats__panel" id="stats-panel" role="tabpanel" aria-labelledby={`stats-tab-${section}`}>
        {section === "boards" ? (
          <BoardsSection />
        ) : section === "friends" ? (
          <FriendsSection />
        ) : section === "you" ? (
          <YouSection />
        ) : (
          <CitySection />
        )}
      </div>
      <Dock />
    </main>
  );
}
