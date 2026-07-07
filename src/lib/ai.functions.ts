import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { GoogleGenAI } from "@google/genai";

const GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";

const InsightInput = z.object({
  currency: z.string().default("USD"),
  totals: z.object({
    income: z.number(),
    expense: z.number(),
    savings: z.number(),
  }),
  byCategory: z.array(z.object({ name: z.string(), amount: z.number() })),
  monthly: z.array(z.object({ month: z.string(), income: z.number(), expense: z.number() })),
});

async function callGateway(body: any) {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error("GEMINI_API_KEY missing");
  }

  const ai = new GoogleGenAI({ apiKey });

  const model =
    body.model?.includes("flash")
      ? "gemini-2.5-flash"
      : "gemini-2.5-pro";

  const system =
    body.messages?.find((m: any) => m.role === "system")?.content ?? "";

  const user = body.messages
    ?.filter((m: any) => m.role === "user")
    .map((m: any) =>
      typeof m.content === "string"
        ? m.content
        : JSON.stringify(m.content)
    )
    .join("\n\n");

  const response = await ai.models.generateContent({
    model,
    contents: `${system}\n\n${user}`,
  });

  return {
    choices: [
      {
        message: {
          content: response.text,
        },
      },
    ],
  };
}

export const generateInsights = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => InsightInput.parse(raw))
  .handler(async ({ data }) => {
    const system = `You are a friendly, sharp personal finance coach. Analyze the user's monthly spending data and produce a short, actionable, encouraging response. Always answer in JSON only.`;
    const user = `Currency: ${data.currency}
Totals this month: income=${data.totals.income}, expense=${data.totals.expense}, savings=${data.totals.savings}.
Spending by category: ${JSON.stringify(data.byCategory)}.
Last months trend: ${JSON.stringify(data.monthly)}.

Return JSON with keys:
- headline (string, <=90 chars, encouraging)
- summary (string, 2-3 sentences)
- tips (array of 3 strings, concrete and specific)
- pattern (string, one detected spending pattern)
- savings_suggestion (string, specific dollar-amount suggestion)
- health_note (string, one line about financial health)`;

    const json = await callGateway({
      model: "google/gemini-3-flash-preview",
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      response_format: { type: "json_object" },
    });
    let text = json?.choices?.[0]?.message?.content ?? "{}";

text = text
  .replace(/^```json\s*/i, "")
  .replace(/^```\s*/i, "")
  .replace(/```$/i, "")
  .trim();
    try {
      return JSON.parse(text) as {
        headline: string; summary: string; tips: string[];
        pattern: string; savings_suggestion: string; health_note: string;
      };
    } catch {
      return {
        headline: "Insights unavailable",
        summary: text.slice(0, 300),
        tips: [],
        pattern: "",
        savings_suggestion: "",
        health_note: "",
      };
    }
  });

const ScanInput = z.object({
  imageDataUrl: z.string().min(20),
  categoryNames: z.array(z.string()),
});

export const scanReceipt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => ScanInput.parse(raw))
  .handler(async ({ data }) => {
    const json = await callGateway({
      model: "google/gemini-2.5-flash",
      messages: [
        {
          role: "system",
          content: `You extract structured expense data from receipt images. Return JSON only.`,
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Extract the receipt. Choose the best-fitting category from this list: ${data.categoryNames.join(", ")}.
Return JSON with keys: merchant (string), amount (number), date (YYYY-MM-DD), category (string exactly from the list), notes (short string).`,
            },
            { type: "image_url", image_url: { url: data.imageDataUrl } },
          ],
        },
      ],
      response_format: { type: "json_object" },
    });
    const text = json?.choices?.[0]?.message?.content ?? "{}";
    try {
      return JSON.parse(text) as {
        merchant: string; amount: number; date: string; category: string; notes: string;
      };
    } catch {
      return { merchant: "", amount: 0, date: new Date().toISOString().slice(0, 10), category: "Other", notes: "" };
    }
  });

const ChatInput = z.object({
  prompt: z.string().min(1).max(2000),
  context: z.object({
    currency: z.string().default("USD"),
    userName: z.string().default("there"),
    totalIncome: z.number(),
    totalExpense: z.number(),
    savings: z.number(),
    byCategory: z.array(z.object({ name: z.string(), amount: z.number() })),
    budgets: z.array(z.object({ category: z.string(), amount: z.number(), month: z.string() })).default([]),
    recentExpenses: z.array(z.object({
      amount: z.number(),
      merchant: z.string().nullable().optional(),
      category: z.string().nullable().optional(),
      date: z.string(),
    })).default([]),
  }),
});

export const chatAssistant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => ChatInput.parse(raw))
  .handler(async ({ data }) => {
    const { prompt, context } = data;
    const system = `You are "Insight Bot", a warm, supportive, upbeat personal finance companion. You always respond conversationally in plain text (no markdown headings, no code blocks), keep answers under 140 words, and use the user's actual numbers whenever relevant. Speak in short sentences. Use encouraging language and specific numeric suggestions. Currency: ${context.currency}. Never sound robotic or generic.`;
    const snapshot = `User: ${context.userName}
Month income: ${context.totalIncome}
Month expenses: ${context.totalExpense}
Net savings this month: ${context.savings}
Spend by category: ${JSON.stringify(context.byCategory)}
Budgets: ${JSON.stringify(context.budgets)}
Recent expenses: ${JSON.stringify(context.recentExpenses)}`;
    const json = await callGateway({
      model: "google/gemini-3-flash-preview",
      messages: [
        { role: "system", content: system },
        { role: "user", content: `Data snapshot:\n${snapshot}\n\nUser asks: ${prompt}` },
      ],
    });
    const text = json?.choices?.[0]?.message?.content ?? "I couldn't come up with anything right now.";
    return { text: String(text).trim() };
  });
