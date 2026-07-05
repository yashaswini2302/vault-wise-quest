import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

export type RobotMood = "idle" | "happy" | "worried" | "celebrating" | "sleeping";

type RobotState = {
  mood: RobotMood;
  message: string | null;
  setMood: (m: RobotMood, message?: string, resetMs?: number) => void;
  celebrate: (message?: string) => void;
  worry: (message?: string) => void;
  happy: (message?: string) => void;
  openPanel: () => void;
  panelOpen: boolean;
  setPanelOpen: (o: boolean) => void;
};

const Ctx = createContext<RobotState | null>(null);

export function RobotProvider({ children }: { children: ReactNode }) {
  const [mood, setMoodState] = useState<RobotMood>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const setMood = useCallback((m: RobotMood, msg?: string, resetMs = 4500) => {
    setMoodState(m);
    setMessage(msg ?? null);
    if (timer.current) clearTimeout(timer.current);
    if (m !== "idle" && m !== "sleeping") {
      timer.current = setTimeout(() => {
        setMoodState("idle");
        setMessage(null);
      }, resetMs);
    }
  }, []);

  const value: RobotState = {
    mood,
    message,
    setMood,
    celebrate: (m) => setMood("celebrating", m),
    worry: (m) => setMood("worried", m),
    happy: (m) => setMood("happy", m),
    openPanel: () => setPanelOpen(true),
    panelOpen,
    setPanelOpen,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useRobot() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useRobot must be inside RobotProvider");
  return v;
}
