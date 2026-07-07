import { useEffect, useRef, useState } from "react";
import { Send, Sparkles, X, Loader2, Bot } from "lucide-react";
import { useRobot } from "./robot-context";
import { useAuth } from "@/lib/auth-context";
import { useAppData } from "@/lib/data";
import { supabase } from "@/integrations/supabase/client";
import { chatAssistant } from "@/lib/ai.functions";
import { formatCurrency, firstOfMonth } from "@/lib/format";
import { toast } from "sonner";

const QUICK = [
  "Analyze my spending",
  "Give me saving tips",
  "Help me budget",
  "Find unusual expenses",
  "Monthly summary",
];

export function RobotAssistant() {
  const { mood, message, openPanel, panelOpen, setPanelOpen } = useRobot();
  const [eye, setEye] = useState({ x: 0, y: 0 });
  const [blink, setBlink] = useState(false);
  const [wave, setWave] = useState(false);
  const [bounce, setBounce] = useState(false);
  const [sleep, setSleep] = useState(false);
  const lastActivity = useRef(Date.now());
  const robotRef = useRef<HTMLButtonElement>(null);

  // eye tracking + activity
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      lastActivity.current = Date.now();
      if (sleep) setSleep(false);
      if (!robotRef.current) return;
      const r = robotRef.current.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy) || 1;
      const max = 2.5;
      setEye({ x: (dx / dist) * Math.min(max, dist / 40), y: (dy / dist) * Math.min(max, dist / 40) });
    };
    window.addEventListener("mousemove", onMove);
    return () => window.removeEventListener("mousemove", onMove);
  }, [sleep]);

  // blink
  useEffect(() => {
    const id = setInterval(() => {
      setBlink(true);
      setTimeout(() => setBlink(false), 140);
    }, 3800 + Math.random() * 2200);
    return () => clearInterval(id);
  }, []);

  // wave occasionally
  useEffect(() => {
    const id = setInterval(() => {
      setWave(true);
      setTimeout(() => setWave(false), 1400);
    }, 22000);
    return () => clearInterval(id);
  }, []);

  // sleep timer
  useEffect(() => {
    const id = setInterval(() => {
      if (Date.now() - lastActivity.current > 60_000) setSleep(true);
    }, 5000);
    return () => clearInterval(id);
  }, []);

  const effectiveMood = sleep ? "sleeping" : mood;

  const bodyColor =
    effectiveMood === "worried" ? "from-amber-400 to-rose-400"
    : effectiveMood === "celebrating" ? "from-fuchsia-400 to-violet-500"
    : effectiveMood === "happy" ? "from-emerald-400 to-sky-400"
    : effectiveMood === "sleeping" ? "from-slate-400 to-slate-500"
    : "from-sky-400 to-indigo-500";

  const mouth =
    effectiveMood === "worried" ? "M8 15 Q12 12 16 15"
    : effectiveMood === "celebrating" ? "M7 13 Q12 19 17 13"
    : effectiveMood === "sleeping" ? "M9 15 L15 15"
    : "M8 14 Q12 17 16 14";

  return (
    <>
      <div className="fixed z-40 bottom-6 right-6 sm:bottom-8 sm:right-8 pointer-events-none">
        {message && !panelOpen && (
          <div className="mb-2 max-w-[220px] rounded-2xl bg-popover border border-border shadow-elegant px-3 py-2 text-xs animate-fade-in-up pointer-events-auto">
            {message}
          </div>
        )}
        <button
          ref={robotRef}
          onClick={() => {
            setBounce(true);
            setTimeout(() => setBounce(false), 400);
            openPanel();
          }}
          aria-label="Open AI assistant"
          className={`pointer-events-auto relative h-16 w-16 sm:h-20 sm:w-20 rounded-full bg-gradient-to-br ${bodyColor} shadow-glow flex items-center justify-center transition-transform ${bounce ? "scale-90" : "hover:scale-105"} ${effectiveMood !== "sleeping" ? "animate-float" : ""}`}
        >
          {/* Antenna */}
          <span className="absolute -top-2 left-1/2 -translate-x-1/2 w-1 h-3 bg-white/70 rounded-full">
            <span className={`absolute -top-1.5 left-1/2 -translate-x-1/2 h-2 w-2 rounded-full ${effectiveMood === "sleeping" ? "bg-slate-300" : "bg-yellow-300 animate-pulse"}`} />
          </span>
          {/* Face */}
          <svg viewBox="0 0 24 24" className="w-11 h-11 sm:w-14 sm:h-14 drop-shadow">
            <rect x="2.5" y="4" width="19" height="16" rx="6" fill="white" fillOpacity="0.95" />
            {/* Eyes */}
            {effectiveMood === "sleeping" ? (
              <>
                <path d="M6 11 Q8 13 10 11" stroke="#334155" strokeWidth="1.4" fill="none" strokeLinecap="round" />
                <path d="M14 11 Q16 13 18 11" stroke="#334155" strokeWidth="1.4" fill="none" strokeLinecap="round" />
                <text x="17" y="7" fontSize="4" fill="#64748b">z</text>
              </>
            ) : (
              <>
                <ellipse cx={8 + eye.x * 0.3} cy={11 + eye.y * 0.3} rx="1.5" ry={blink ? 0.15 : 1.5} fill="#0f172a" />
                <ellipse cx={16 + eye.x * 0.3} cy={11 + eye.y * 0.3} rx="1.5" ry={blink ? 0.15 : 1.5} fill="#0f172a" />
                {!blink && (
                  <>
                    <circle cx={8.4 + eye.x * 0.3} cy={10.6 + eye.y * 0.3} r="0.4" fill="white" />
                    <circle cx={16.4 + eye.x * 0.3} cy={10.6 + eye.y * 0.3} r="0.4" fill="white" />
                  </>
                )}
              </>
            )}
            {/* Cheeks (happy/celebrating) */}
            {(effectiveMood === "happy" || effectiveMood === "celebrating") && (
              <>
                <circle cx="6" cy="14" r="1" fill="#fda4af" opacity="0.6" />
                <circle cx="18" cy="14" r="1" fill="#fda4af" opacity="0.6" />
              </>
            )}
            {/* Mouth */}
            <path d={mouth} stroke="#0f172a" strokeWidth="1.4" fill="none" strokeLinecap="round" />
          </svg>
          {/* Waving hand */}
          {wave && effectiveMood !== "sleeping" && (
            <span className="absolute -right-2 top-3 origin-bottom-left" style={{ animation: "robot-wave 1.4s ease-in-out" }}>
              <span className="block h-4 w-4 rounded-full bg-white/95 shadow" />
            </span>
          )}
          {/* Celebration sparkles */}
          {effectiveMood === "celebrating" && (
            <>
              <Sparkles className="absolute -top-3 -left-3 h-4 w-4 text-yellow-300 animate-pulse" />
              <Sparkles className="absolute -bottom-2 -right-2 h-4 w-4 text-pink-300 animate-pulse" />
            </>
          )}
        </button>
      </div>

      {panelOpen && <AssistantPanel onClose={() => setPanelOpen(false)} />}
    </>
  );
}

type Msg = { role: "user" | "assistant"; text: string };

function AssistantPanel({ onClose }: { onClose: () => void }) {
  const { user, guestUser } = useAuth();
  const { expenses, incomes, budgets, categories } = useAppData();
  const isGuest = !user && !!guestUser;
  const name = user?.user_metadata?.display_name || user?.email?.split("@")[0] || guestUser?.display_name || "there";
  const [messages, setMessages] = useState<Msg[]>([
    { role: "assistant", text: `Hi ${name}! I'm Insight Bot 👋 What would you like help with today?` },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  async function send(prompt: string) {
    if (!prompt.trim() || loading) return;
    setMessages((m) => [...m, { role: "user", text: prompt }]);
    setInput("");

    // Guest users have no authenticated session — don't call the protected AI endpoint.
    if (isGuest || !user) {
      setMessages((m) => [
        ...m,
        { role: "assistant", text: "AI Assistant is available after signing in. Please sign in to chat with me!" },
      ]);
      return;
    }

    setLoading(true);
    try {
      // Ensure we have a valid session with an access token before calling the AI.
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        setMessages((m) => [
          ...m,
          { role: "assistant", text: "AI Assistant is available after signing in. Please sign in to chat with me!" },
        ]);
        return;
      }
      const startMonth = firstOfMonth(new Date());
      const monthExp = expenses.filter((e) => e.occurred_on >= startMonth);
      const monthInc = incomes.filter((i) => i.occurred_on >= startMonth);
      const totalIncome = monthInc.reduce((s, i) => s + Number(i.amount), 0);
      const totalExpense = monthExp.reduce((s, e) => s + Number(e.amount), 0);
      const byCat = new Map<string, number>();
      monthExp.forEach((e) => {
        const c = categories.find((c) => c.id === e.category_id);
        const n = c?.name ?? "Other";
        byCat.set(n, (byCat.get(n) ?? 0) + Number(e.amount));
      });
      const res = await chatAssistant({
        data: {
          prompt,
          context: {
            currency: "USD",
            userName: name,
            totalIncome,
            totalExpense,
            savings: totalIncome - totalExpense,
            byCategory: Array.from(byCat.entries()).map(([n, a]) => ({ name: n, amount: a })),
            budgets: budgets.map((b) => ({
              category: categories.find((c) => c.id === b.category_id)?.name ?? "All",
              amount: Number(b.amount),
              month: b.month,
            })),
            recentExpenses: monthExp.slice(0, 10).map((e) => ({
              amount: Number(e.amount),
              merchant: e.merchant,
              category: categories.find((c) => c.id === e.category_id)?.name,
              date: e.occurred_on,
            })),
          },
        },
      });
      setMessages((m) => [...m, { role: "assistant", text: res.text }]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "";
      // Show a friendly, non-technical message instead of raw/auth errors.
      const friendly = /unauthorized|authorization|401|token/i.test(msg)
        ? "AI Assistant is available after signing in. Please sign in to chat with me!"
        : "I'm having trouble connecting right now. Please try again.";
      setMessages((m) => [...m, { role: "assistant", text: friendly }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-end p-4 sm:p-6 pointer-events-none">
      <div className="absolute inset-0 bg-background/40 backdrop-blur-sm pointer-events-auto" onClick={onClose} />
      <div className="relative pointer-events-auto w-full sm:w-[420px] max-h-[85vh] h-[600px] glass rounded-3xl shadow-elegant flex flex-col animate-fade-in-up">
        <div className="flex items-center justify-between p-4 border-b border-border">
          <div className="flex items-center gap-2">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-sky-400 to-indigo-500 flex items-center justify-center shadow-glow">
              <Bot className="h-5 w-5 text-white" />
            </div>
            <div>
              <div className="font-display font-bold">Insight Bot</div>
              <div className="text-xs text-muted-foreground">Your AI money buddy</div>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-accent"><X className="h-4 w-4" /></button>
        </div>

        <div ref={scroller} className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm whitespace-pre-wrap ${
                m.role === "user"
                  ? "bg-primary text-primary-foreground"
                  : "bg-accent/60 text-foreground"
              }`}>{m.text}</div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="rounded-2xl bg-accent/60 px-3 py-2 text-sm flex items-center gap-2">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Thinking…
              </div>
            </div>
          )}
        </div>

        <div className="px-3 pb-2">
          <div className="flex flex-wrap gap-1.5 mb-2">
            {QUICK.map((q) => (
              <button key={q} onClick={() => send(q)} disabled={loading}
                className="text-xs rounded-full border border-border px-2.5 py-1 hover:bg-accent disabled:opacity-50">
                {q}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => { e.preventDefault(); send(input); }}
            className="flex items-center gap-2 rounded-2xl border border-input bg-background/60 pl-3 pr-1 py-1"
          >
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask me anything…"
              className="flex-1 bg-transparent text-sm py-2 outline-none" />
            <button type="submit" disabled={loading || !input.trim()}
              className="h-8 w-8 rounded-xl gradient-primary flex items-center justify-center text-primary-foreground disabled:opacity-50">
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
