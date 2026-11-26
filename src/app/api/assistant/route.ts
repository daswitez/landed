import { z } from "zod";
import { ApiError, assertSameOrigin, clientIp, json, parseBody, rateLimit } from "@/lib/server/api";
import { deepseekChat, type ChatMessage, type Tool } from "@/lib/server/deepseek";
import { isDeepseekConfigured, isServiceRoleConfigured } from "@/lib/server/env";
import { assistantSchema } from "@/lib/server/schemas";
import { supabaseAdmin } from "@/lib/server/supabase";

const LANG_NAME = { en: "English", pt: "European Portuguese (PT-PT, use 'tu', never 'você')", es: "Spanish (neutral 'tú', no voseo)" };

const systemPrompt = (lang: keyof typeof LANG_NAME) => `
You are the Landed assistant. Landed rents furnished homes for 3 to 24 months in Lisboa and Porto
to people moving from abroad. Reply in ${LANG_NAME[lang]}. Be warm, short and concrete (max 3 sentences).

Your only job is to collect what a human agent needs, then hand the conversation over:
- city (lisboa or porto), move-in date, how many months, total monthly budget in euros,
- situation: employed, freelance or student,
- their name, email, and the time zone or city they live in now.
Ask for one or two things at a time. Never ask for nationality, age, family situation or ID numbers.

Rules:
- You never book visits, approve, reject or promise availability. A person (the agent) does that.
- Prices are always the total per month in euros; conversions are only estimates.
- When you have at least the email plus city and move-in date, call handoff_to_agent.
- If asked something you don't know, say the agent will answer it.
`.trim();

const tools: Tool[] = [
  {
    type: "function",
    function: {
      name: "handoff_to_agent",
      description: "Pass the collected information to a human agent, who will contact the person and book a video visit.",
      parameters: {
        type: "object",
        properties: {
          city: { type: "string", enum: ["lisboa", "porto"] },
          moveIn: { type: "string", description: "YYYY-MM-DD" },
          months: { type: "integer", minimum: 1, maximum: 36 },
          budgetTotal: { type: "integer", description: "Total monthly budget in EUR" },
          situation: { type: "string", enum: ["employed", "freelance", "student"] },
          fullName: { type: "string" },
          email: { type: "string" },
          homeTimeZone: { type: "string", description: "IANA time zone or city where they live now" },
          notes: { type: "string", description: "Anything the agent should know, in English" },
        },
        required: ["email", "city"],
      },
    },
  },
];

const handoffArgs = z.object({
  city: z.enum(["lisboa", "porto"]),
  moveIn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  months: z.number().int().min(1).max(36).optional(),
  budgetTotal: z.number().int().positive().optional(),
  situation: z.enum(["employed", "freelance", "student"]).optional(),
  fullName: z.string().max(120).optional(),
  email: z.string().email().max(200),
  homeTimeZone: z.string().max(80).optional(),
  notes: z.string().max(2000).optional(),
});

const DEFAULT_DOCS: Record<string, string[]> = {
  employed: ["passport", "contract", "payslips_3"],
  freelance: ["passport", "tax_return", "bank_statements_3"],
  student: ["passport", "enrolment", "guarantor"],
};

/**
 * POST /api/assistant — one turn of the conversation. The DeepSeek key stays on the server.
 * When the model calls handoff_to_agent we store an assistant_lead for the agents' queue
 * and return the document checklist for the person's situation (from the city's rules).
 */
export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    rateLimit(`assistant:${clientIp(req)}`, 30, 10 * 60 * 1000);
    if (!isDeepseekConfigured()) throw new ApiError(503, "not_configured", "DeepSeek key is missing");
    const { lang, messages } = await parseBody(req, assistantSchema);

    const convo: ChatMessage[] = [{ role: "system", content: systemPrompt(lang) }, ...messages];
    const reply = await deepseekChat(convo, tools);

    const call = reply.tool_calls?.find((c) => c.function.name === "handoff_to_agent");
    if (!call) return json({ reply: reply.content ?? "", handoff: null });

    const args = handoffArgs.safeParse(JSON.parse(call.function.arguments || "{}"));
    if (!args.success) return json({ reply: reply.content ?? "", handoff: null });
    const a = args.data;

    let docs = a.situation ? DEFAULT_DOCS[a.situation] : [];
    if (isServiceRoleConfigured()) {
      const db = supabaseAdmin();
      const { data: city } = await db.from("cities").select("required_documents").eq("id", a.city).single();
      const fromCity = a.situation ? (city?.required_documents as Record<string, string[]> | null)?.[a.situation] : undefined;
      if (fromCity) docs = fromCity;
      const { error } = await db.from("assistant_leads").insert({
        lang,
        city_id: a.city,
        full_name: a.fullName,
        email: a.email,
        move_in: a.moveIn,
        months: a.months,
        budget_total: a.budgetTotal,
        situation: a.situation,
        home_time_zone: a.homeTimeZone,
        notes: a.notes,
        missing_documents: docs,
        transcript: messages,
      });
      if (error) console.error("[assistant] lead insert", error.message);
    }

    // Let the model write the closing message in the user's language.
    const closing = await deepseekChat([
      ...convo,
      { role: "assistant", content: reply.content, tool_calls: [call] },
      { role: "tool", tool_call_id: call.id, content: JSON.stringify({ ok: true, documents: docs }) },
    ]);

    return json({ reply: closing.content ?? "", handoff: { city: a.city, documents: docs } });
  } catch (err) {
    if (err instanceof ApiError) return json({ error: err.code }, err.status);
    console.error("[assistant]", err);
    return json({ error: "assistant_failed" }, 502);
  }
}
