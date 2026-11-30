import { createContext, useContext, useMemo } from "react";

/**
 * The product is dark. There is no light theme and no system preference to follow.
 *
 * The attribute is set by the document and by the head script. This provider does not read
 * localStorage and does not listen to prefers-color-scheme, so an old stored value cannot flip it.
 */

export type Theme = "dark";

type ThemeValue = {
  theme: Theme;
  followsSystem: false;
  setTheme: (theme: Theme) => void;
  useSystemTheme: () => void;
};

const ThemeContext = createContext<ThemeValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const value = useMemo<ThemeValue>(
    () => ({
      theme: "dark",
      followsSystem: false,
      setTheme: () => {
        document.documentElement.setAttribute("data-theme", "dark");
      },
      useSystemTheme: () => {
        document.documentElement.setAttribute("data-theme", "dark");
      },
    }),
    [],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return ctx;
}
