import type { ReactNode } from "react";
import type { Fix } from "@/location/locate";

// Preview only: the viewer's position comes from the fixture.
export const preview: { fix: Fix | null } = { fix: null };

export function LocationProvider({ children }: { children: ReactNode }) {
  return children;
}

export function useLocation() {
  return { fix: preview.fix, status: preview.fix ? "ready" : "idle", refresh: async () => preview.fix };
}
