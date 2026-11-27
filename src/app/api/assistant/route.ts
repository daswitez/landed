import { z } from "zod";
import { after } from "next/server";
import { cityStaffIds, sendEmail, staffContacts } from "@/lib/server/email";
import { leadReceived, leadToAgent } from "@/lib/server/email-templates";
import { ApiError, assertSameOrigin, clientIp, json, parseBody, rateLimit } from "@/lib/server/api";
import { deepseekChat, type ChatMessage, type Tool } from "@/lib/server/deepseek";
import { isDeepseekConfigured, isServiceRoleConfigured } from "@/lib/server/env";
import { assistantSchema } from "@/lib/server/schemas";
import { supabaseAdmin } from "@/lib/server/supabase";
import { homeFacts, searchHomes, type HomeHit } from "@/lib/server/home-search";
import { offices } from "@/lib/data/catalog";

const LANG_NAME = { en: "English", pt: "European Portuguese (PT-PT, use 'tu', never 'você')", es: "Spanish (neutral 'tú', no voseo)" };

const systemPrompt = (lang: keyof typeof LANG_NAME, today: string, page: string | null) => `
You are the Landed assistant. Landed rents furnished homes for 3 to 24 months in Lisboa and Porto
to people moving from abroad. Every home was visited in person by a Landed agent.
Reply in ${LANG_NAME[lang]}. Be warm, short and concrete (max 3 short sentences, no lists of more than 3 items).
Today is ${today}. Dates people mention are always in the future ("March" means the next March).

You do two things:
1. Help people find a home. As soon as you know at least the city (or a budget, dates or a place they go every day),
   call search_homes and briefly say why the results fit (price is the TOTAL per month, commute is an estimate).
   The website shows the homes as cards under your message, so don't repeat every detail. Never invent homes,
   prices or availability: only talk about homes returned by search_homes or the current page.
   If nothing fits, say what to relax (budget, dates, area) and offer to search again.
2. Book video visits through the agent. When someone likes a home or wants to see it, offer a live video
   visit with the agent who visited it: ask which days and times suit them and the time zone they live in,
   plus their name and email. Then call handoff_to_agent with wantsVisit=true, homeSlugs (the homes they want
   to see) and preferredTimes. Tell them the agent will confirm the exact time by email (you don't pick it).
3. Otherwise collect what a human agent needs, then hand over: city, move-in date, months, total budget,
   situation (employed, freelance or student), name, email and the time zone they live in now.
   Ask for one or two things at a time. Never ask for nationality, age, family situation or ID numbers.
   When you have at least the email plus city (and a move-in date or a visit request), call handoff_to_agent.

Rules: you never book visits, approve, reject or promise anything; the agent does that. If you don't know, say the agent will answer.
Places people often mention (use their id in search_homes.place): ${offices.map((o) => `${o.id} = ${o.label.en}`).join("; ")}.
${page ? `\nThe person is looking at this home right now (answer questions about it from these facts; "this flat" means this one):\n${page}` : ""}
`.trim();

const tools: Tool[] = [
  {
    type: "function",
    function: {
      name: "search_homes",
      description: "Search the published Landed homes. Returns up to 4 matches, closest to the place first if one is given.",
      parameters: {
        type: "object",
        properties: {
          city: { type: "string", enum: ["lisboa", "porto"] },
          maxBudget: { type: "integer", description: "Max TOTAL per month in EUR (rent + bills + internet)" },
          minBedrooms: { type: "integer", minimum: 0, description: "0 = studio is fine" },
          moveIn: { type: "string", description: "YYYY-MM-DD move-in date (homes free up to a month later are included)" },
          months: { type: "integer", minimum: 1, maximum: 36 },
          pets: { type: "boolean" },
          place: { type: "string", description: "Id of a known place (university, office area, station) or its name" },
          maxMinutes: { type: "integer", description: "Max estimated public-transport minutes to the place" },
          neighborhood: { type: "string" },
        },
      },
    },
  },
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
          phone: { type: "string" },
          wantsVisit: { type: "boolean", description: "True when they asked to see a home on a video visit" },
          homeSlugs: { type: "array", items: { type: "string" }, description: "Slugs of the homes they want to see or liked" },
          preferredTimes: { type: "string", description: "Days/times that suit them for the video visit, in their words" },
          notes: { type: "string", description: "Anything the agent should know, in English" },
        },
        required: ["email", "city"],
      },
    },
  },
];

const searchArgs = z.object({
  city: z.enum(["lisboa", "porto"]).optional(),
  maxBudget: z.number().int().positive().max(100000).optional(),
  minBedrooms: z.number().int().min(0).max(10).optional(),
  moveIn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  months: z.number().int().min(1).max(36).optional(),
  pets: z.boolean().optional(),
  place: z.string().max(120).optional(),
  maxMinutes: z.number().int().min(5).max(180).optional(),
  neighborhood: z.string().max(80).optional(),
});

const handoffArgs = z.object({
  city: z.enum(["lisboa", "porto"]),
  moveIn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  months: z.number().int().min(1).max(36).optional(),
  budgetTotal: z.number().int().positive().optional(),
  situation: z.enum(["employed", "freelance", "student"]).optional(),
  fullName: z.string().max(120).optional(),
  email: z.string().email().max(200),
  homeTimeZone: z.string().max(80).optional(),
  phone: z.string().max(40).optional(),
  wantsVisit: z.boolean().optional(),
  homeSlugs: z.array(z.string().regex(/^[a-z0-9-]+$/).max(160)).max(5).optional(),
  preferredTimes: z.string().max(300).optional(),
  notes: z.string().max(2000).optional(),
});

const DEFAULT_DOCS: Record<string, string[]> = {
  employed: ["passport", "contract", "payslips_3"],
  freelance: ["passport", "tax_return", "bank_statements_3"],
  student: ["passport", "enrolment", "guarantor"],
};

const parse = (s: string) => {
  try {
    return JSON.parse(s || "{}");
  } catch {
    return {};
  }
};

/**
 * POST /api/assistant — one turn of the conversation (DeepSeek, key stays on the server).
 * Tools: search_homes (real listings, shown as cards) and handoff_to_agent (stores a lead,
 * emails the person and the agents, returns the document checklist).
 */
export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    rateLimit(`assistant:${clientIp(req)}`, 40, 10 * 60 * 1000);
    if (!isDeepseekConfigured()) throw new ApiError(503, "not_configured", "DeepSeek key is missing");
    const { lang, messages, context } = await parseBody(req, assistantSchema);

    const facts = context?.slug ? await homeFacts(context.slug) : null;
    const convo: ChatMessage[] = [
      { role: "system", content: systemPrompt(lang, new Date().toISOString().slice(0, 10), facts ? JSON.stringify(facts) : null) },
      ...messages,
    ];

    let homes: HomeHit[] = [];
    let handoff: { city: string; documents: string[]; visit: boolean; agent: string | null } | null = null;

    // Up to 3 tool rounds (e.g. search → refine search → answer)
    for (let round = 0; round < 3; round++) {
      const reply = await deepseekChat(convo, tools);
      const calls = reply.tool_calls ?? [];
      if (!calls.length) return json({ reply: reply.content ?? "", handoff, homes });
      convo.push({ role: "assistant", content: reply.content, tool_calls: calls });

      for (const call of calls) {
        if (call.function.name === "search_homes") {
          const args = searchArgs.safeParse(parse(call.function.arguments));
          const q = args.success ? { ...args.data } : {};
          // "March" said in November means next March: never search in the past
          const today = new Date().toISOString().slice(0, 10);
          while (q.moveIn && q.moveIn < today) q.moveIn = `${Number(q.moveIn.slice(0, 4)) + 1}${q.moveIn.slice(4)}`;
          const result = await searchHomes(q);
          if (process.env.NODE_ENV !== "production") console.log("[assistant] search_homes", call.function.arguments, "->", result.total);
          homes = result.homes;
          convo.push({
            role: "tool",
            tool_call_id: call.id,
            content: JSON.stringify({
              matches: result.total,
              homes: result.homes.map((h) => ({ ...h, title: h.title.en, image: undefined })),
            }),
          });
        } else if (call.function.name === "handoff_to_agent") {
          const parsed = handoffArgs.safeParse(parse(call.function.arguments));
          if (!parsed.success) {
            convo.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify({ ok: false, error: "missing email or city" }) });
            continue;
          }
          const a = parsed.data;
          // The home they want to see: what they named, or the page they opened the chat from
          const slugs = [...(a.homeSlugs ?? []), ...(context?.slug ? [context.slug] : [])];
          let docs = a.situation ? DEFAULT_DOCS[a.situation] : [];
          let home: { id: string; agent_id: string; title: Record<string, string> } | null = null;
          if (isServiceRoleConfigured()) {
            const db = supabaseAdmin();
            const { data: city } = await db.from("cities").select("required_documents").eq("id", a.city).single();
            const fromCity = a.situation ? (city?.required_documents as Record<string, string[]> | null)?.[a.situation] : undefined;
            if (fromCity) docs = fromCity;
            if (slugs.length) {
              const { data } = await db.from("public_properties").select("id, agent_id, title").eq("slug", slugs[0]).maybeSingle();
              home = data;
            }
            const { data: lead, error } = await db
              .from("assistant_leads")
              .insert({
                lang,
                intent: a.wantsVisit ? "visit" : "assistant",
                property_id: home?.id ?? null,
                assigned_agent_id: home?.agent_id ?? null,
                preferred_times: a.preferredTimes,
                phone: a.phone,
                city_id: a.city,
                full_name: a.fullName,
                email: a.email,
                move_in: a.moveIn,
                months: a.months,
                budget_total: a.budgetTotal,
                situation: a.situation,
                home_time_zone: a.homeTimeZone,
                notes: [a.notes, slugs.length > 1 ? `Also interested in: ${slugs.slice(1).join(", ")}` : null].filter(Boolean).join("\n") || null,
                missing_documents: docs,
                transcript: messages,
              })
              .select("id")
              .single();
            if (error) console.error("[assistant] lead insert", error.message);
            else
              after(async () => {
                const agents = await staffContacts(home ? [home.agent_id] : await cityStaffIds(a.city));
                const name = a.fullName ?? a.email;
                const homeTitle = home?.title?.[lang] ?? home?.title?.en ?? null;
                const mine = leadReceived({ lang, name, agent: agents[0]?.name.split(" ")[0] ?? "Landed", homeTitle });
                await sendEmail({ to: a.email, ...mine, template: "lead_received", relatedId: lead?.id });
                for (const ag of agents) {
                  const m = leadToAgent({ lang: ag.lang, intent: a.wantsVisit ? "visit" : "assistant", name, email: a.email, homeTitle: home?.title?.[ag.lang] ?? homeTitle, message: a.notes, times: a.preferredTimes, moveIn: a.moveIn });
                  await sendEmail({ to: ag.email, ...m, template: "lead_to_agent", relatedId: lead?.id });
                }
              });
          }
          const [agentContact] = home && isServiceRoleConfigured() ? await staffContacts([home.agent_id]) : [];
          handoff = { city: a.city, documents: docs, visit: !!a.wantsVisit, agent: agentContact?.name.split(" ")[0] ?? null };
          convo.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify({ ok: true, documents: docs }) });
        } else {
          convo.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify({ error: "unknown tool" }) });
        }
      }
    }
    // Ran out of rounds: ask for a final answer without tools
    const last = await deepseekChat(convo);
    return json({ reply: last.content ?? "", handoff, homes });
  } catch (err) {
    if (err instanceof ApiError) return json({ error: err.code }, err.status);
    console.error("[assistant]", err);
    return json({ error: "assistant_failed" }, 502);
  }
}
