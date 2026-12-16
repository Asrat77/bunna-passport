import type { ReactNode } from "react";

/** A filter or segment chip; selected is ink on surface. */
export function FilterChip({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" className="chip chip--filter" aria-pressed={selected} onClick={onClick}>
      {children}
    </button>
  );
}

/** A tag a café is known for. With onClick it's a button (find cafés with this tag). */
export function TagChip({ children, onClick, label }: { children: ReactNode; onClick?: () => void; label?: string }) {
  if (!onClick) return <span className="chip chip--tag">{children}</span>;
  return (
    <button type="button" className="chip chip--tag chip--tappable" onClick={onClick} aria-label={label}>
      {children}
    </button>
  );
}

/** The dashed "add something" chip: Suggest edit, Note. */
export function AddChip({ onClick, icon, children, pressed }: { onClick: () => void; icon?: ReactNode; children: ReactNode; pressed?: boolean }) {
  return (
    <button type="button" className="chip chip--add" onClick={onClick} aria-pressed={pressed}>
      {icon}
      {children}
    </button>
  );
}
