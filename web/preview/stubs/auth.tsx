import type { ReactNode } from "react";

// Preview only: a signed-in viewer with no network sign-in.
const auth = {
  status: "signedIn" as const,
  user: null,
  firstName: "Asrat",
  telegramId: "1",
  signInWithEmail: async () => {},
  signOut: async () => {},
  retry: () => {},
};

export function AuthProvider({ children }: { children: ReactNode }) {
  return children;
}

export function useAuth() {
  return auth;
}
