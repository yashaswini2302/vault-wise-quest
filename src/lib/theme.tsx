import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

type Theme = "dark" | "light" | "system";
type ThemeContext = { theme: Theme; setTheme: (t: Theme) => void; resolved: "dark" | "light" };

const Ctx = createContext<ThemeContext | null>(null);
const KEY = "expense-tracker-theme";

function apply(theme: Theme): "dark" | "light" {
  if (typeof window === "undefined") return "dark";
  const root = document.documentElement;
  const resolved =
    theme === "system"
      ? window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
      : theme;
  root.classList.toggle("dark", resolved === "dark");
  return resolved;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("dark");
  const [resolved, setResolved] = useState<"dark" | "light">("dark");

  useEffect(() => {
    const stored = (typeof window !== "undefined" && localStorage.getItem(KEY)) as Theme | null;
    const t = stored ?? "dark";
    setThemeState(t);
    setResolved(apply(t));
  }, []);

  useEffect(() => {
    if (theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const cb = () => setResolved(apply("system"));
    mq.addEventListener("change", cb);
    return () => mq.removeEventListener("change", cb);
  }, [theme]);

  const setTheme = (t: Theme) => {
    setThemeState(t);
    setResolved(apply(t));
    if (typeof window !== "undefined") localStorage.setItem(KEY, t);
  };

  return <Ctx.Provider value={{ theme, setTheme, resolved }}>{children}</Ctx.Provider>;
}

export function useTheme() {
  const v = useContext(Ctx);
  if (!v) return { theme: "dark" as Theme, setTheme: () => {}, resolved: "dark" as const };
  return v;
}
