import "server-only";
import { z } from "zod";

const lang = z.enum(["en", "pt", "es"]);
const localized = z.object({ en: z.string().min(1).max(200), pt: z.string().min(1).max(200), es: z.string().min(1).max(200) });
const localizedLong = z.object({ en: z.string().max(5000), pt: z.string().max(5000), es: z.string().max(5000) }).partial();
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const optionalText = (max: number) =>
  z.string().trim().max(max).optional().transform((v) => (v ? v : undefined));

/** Public form: owner asks an agent to list their home. */
export const ownerRequestSchema = z.object({
  lang: lang.default("en"),
  website: z.string().optional(), // honeypot
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email().max(200),
  phone: optionalText(40),
  city: z.string().min(1).max(40),
  address: z.string().trim().min(3).max(300),
  type: z.enum(["studio", "t1", "t2", "t3"]),
  furnished: z.enum(["yes", "partly", "no"]).optional(),
  availableFrom: isoDate.optional().or(z.literal("").transform(() => undefined)),
  expectedRent: z
    .string()
    .regex(/^\d{2,6}$/)
    .transform(Number)
    .optional()
    .or(z.literal("").transform(() => undefined)),
  message: optionalText(2000),
  consent: z.literal("yes"),
});

export const ownerRequestUpdateSchema = z.object({
  status: z.enum(["new", "contacted", "visit_scheduled", "converted", "declined"]).optional(),
  assignToMe: z.boolean().optional(),
  assignedAgentId: z.uuid().nullable().optional(), // admin only
  agentNotes: z.string().max(5000).optional(),
});

export const propertyCreateSchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(120),
  cityId: z.string().min(1),
  neighborhoodId: z.string().min(1).optional(),
  ownerId: z.uuid().optional(),
  ownerRequestId: z.uuid().optional(),
  agentId: z.uuid().optional(), // admin may register on behalf of an agent
  title: localized,
  description: localizedLong.default({}),
  address: z.string().min(3).max(300),
  lng: z.number().min(-180).max(180),
  lat: z.number().min(-90).max(90),
  bedrooms: z.number().int().min(0).max(10),
  areaM2: z.number().int().positive().optional(),
  rent: z.number().int().positive(),
  bills: z.number().int().min(0).default(0),
  internet: z.number().int().min(0).default(0),
  depositMonths: z.number().int().min(0).max(6).default(2),
  minMonths: z.number().int().min(1).max(24).default(3),
  maxMonths: z.number().int().min(1).max(36).default(12),
  availableFrom: isoDate.optional(),
  furnished: z.boolean().default(true),
  petsAllowed: z.boolean().default(false),
  visitedOn: isoDate.optional(),
  videoUrl: z.url().optional(),
  categoryIds: z.array(z.string()).max(10).default([]),
  submitForReview: z.boolean().default(true),
});

// Edits are partial: drop every .default() first, or a PATCH that only changes the status would
// reset bills, internet, stay length, pets, categories and descriptions to their defaults.
const createFields = propertyCreateSchema.omit({ slug: true, ownerRequestId: true, agentId: true, submitForReview: true }).shape;
const withoutDefaults = Object.fromEntries(
  Object.entries(createFields).map(([k, v]) => [k, v instanceof z.ZodDefault ? v.unwrap() : v]),
) as { [K in keyof typeof createFields]: (typeof createFields)[K] extends z.ZodDefault<infer T> ? T : (typeof createFields)[K] };

export const propertyUpdateSchema = z
  .object(withoutDefaults)
  .partial()
  .extend({
    status: z.enum(["draft", "pending_review", "reserved", "archived"]).optional(),
    // Admin only (enforced again by a database trigger):
    featured: z.boolean().optional(),
    featuredOrder: z.number().int().min(0).max(999).nullable().optional(),
  });

export const reviewSchema = z.object({
  decision: z.enum(["approve", "reject"]),
  note: z.string().max(2000).optional(),
});

export const rentalCreateSchema = z
  .object({
    propertyId: z.uuid(),
    tenantId: z.uuid().optional(),
    tenantName: z.string().trim().min(2).max(120).optional(),
    tenantEmail: z.string().trim().email().max(200).optional(),
    startDate: isoDate,
    endDate: isoDate.optional(),
    monthlyRent: z.number().int().positive(),
  })
  .refine((r) => r.tenantId || r.tenantName, { message: "tenantId or tenantName is required", path: ["tenantName"] });

export const rentalUpdateSchema = z.object({
  status: z.enum(["active", "ended", "cancelled"]).optional(),
  endDate: isoDate.optional(),
});

export const settingsSchema = z.object({
  commissionPercent: z.number().min(0).max(100).multipleOf(0.01),
});

export const roleUpdateSchema = z.object({
  role: z.enum(["admin", "agent", "tenant", "owner"]).optional(),
  cityId: z.string().nullable().optional(),
});

export const signUpSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(10).max(200),
  fullName: z.string().trim().min(2).max(120),
  accountType: z.enum(["tenant", "owner"]).default("tenant"),
  lang: lang.default("en"),
  // Checkbox: "on" from a plain form post, true from fetch()
  consent: z.union([z.literal("on"), z.literal(true)]),
});

export const signInSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(1).max(200),
  next: z.string().max(300).optional(),
});

/** Empty form fields become null ("not set"). */
const blankToNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
const nullable = <T extends z.ZodType>(schema: T) => z.preprocess(blankToNull, schema.nullable().optional());

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: nullable(z.string().trim().max(40).regex(/^[+\d][\d\s().-]{5,}$/)),
  preferredLang: lang,
  situation: nullable(z.enum(["employed", "freelance", "student"])),
  moveIn: nullable(isoDate),
  stayMonths: nullable(z.coerce.number().int().min(1).max(36)),
  budgetMax: nullable(z.coerce.number().int().min(0).max(100000)),
  timezone: nullable(
    z.string().max(64).refine((tz) => {
      try {
        new Intl.DateTimeFormat("en", { timeZone: tz });
        return true;
      } catch {
        return false;
      }
    }),
  ),
  about: nullable(z.string().trim().max(600)),
});

export const savedHomeSchema = z.object({
  slug: z.string().trim().min(1).max(160).regex(/^[a-z0-9-]+$/),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  lang: lang.default("en"),
});

export const resetPasswordSchema = z.object({
  password: z.string().min(10).max(200),
});

export const assistantSchema = z.object({
  lang: lang.default("en"),
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(4000) }))
    .min(1)
    .max(40),
  // The page the chat was opened from (a listing), so "this flat" makes sense
  context: z.object({ slug: z.string().trim().max(160).regex(/^[a-z0-9-]+$/).optional() }).optional(),
  // Homes already shown as cards earlier in this chat (the model only sees text, not those cards)
  shown: z.array(z.string().trim().max(160).regex(/^[a-z0-9-]+$/)).max(12).optional(),
});

/** Public: a person asks about a home (visit, apply, question) or writes to us (contact). */
export const leadSchema = z.object({
  lang: lang.default("en"),
  website: z.string().optional(), // honeypot
  intent: z.enum(["visit", "apply", "ask", "contact"]),
  slug: z.string().trim().max(160).regex(/^[a-z0-9-]+$/).optional(),
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email().max(200),
  phone: optionalText(40),
  message: optionalText(2000),
  preferredTimes: optionalText(300),
  moveIn: isoDate.optional().or(z.literal("").transform(() => undefined)),
  months: z.coerce.number().int().min(1).max(36).optional().or(z.literal("").transform(() => undefined)),
  situation: z.enum(["employed", "freelance", "student"]).optional().or(z.literal("").transform(() => undefined)),
  timeZone: optionalText(64),
  consent: z.union([z.literal("on"), z.literal("yes"), z.literal(true)]),
});

export const leadUpdateSchema = z.object({
  status: z.enum(["new", "contacted", "visit_scheduled", "closed"]).optional(),
  assignToMe: z.boolean().optional(),
  assignedAgentId: z.uuid().nullable().optional(), // admin only
  agentNotes: z.string().max(5000).optional(),
  documentsReceived: z.array(z.string().regex(/^[a-z0-9_]+$/).max(40)).max(20).optional(),
  // Follow-up: when to act next and what (null clears it)
  nextActionAt: z.iso.datetime({ offset: true }).nullable().optional(),
  nextActionNote: z.string().trim().max(300).nullable().optional(),
});

/** Staff book a video visit (from a request or for anyone). */
export const visitCreateSchema = z.object({
  leadId: z.uuid().optional(),
  propertyId: z.uuid().optional(),
  tenantName: z.string().trim().min(1).max(120),
  tenantEmail: z.string().trim().toLowerCase().email().max(200),
  tenantTimeZone: z.string().max(64).optional(),
  lang: lang.default("en"),
  startsAt: z.iso.datetime({ offset: true }),
  durationMin: z.number().int().min(10).max(120).default(30),
  meetingUrl: z.url().max(300).optional(),
  notes: z.string().max(2000).optional(),
});

export const visitUpdateSchema = z.object({
  status: z.enum(["scheduled", "done", "cancelled", "no_show"]).optional(),
  notes: z.string().max(2000).optional(),
  // Reschedule: new start (the person gets an updated invite)
  startsAt: z.iso.datetime({ offset: true }).optional(),
});

/** Public self-booking from a home page (or the assistant) into a free slot. */
export const selfBookSchema = z.object({
  lang: lang.default("en"),
  website: z.string().optional(), // honeypot
  slug: z.string().trim().max(160).regex(/^[a-z0-9-]+$/),
  startsAt: z.iso.datetime({ offset: true }),
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email().max(200),
  phone: z.string().trim().max(40).optional(),
  timeZone: z.string().max(64).optional(),
  notes: z.string().trim().max(1000).optional(),
  consent: z.literal(true),
});

/** Weekly hours of an agent (Lisbon time). */
export const availabilitySchema = z.object({
  agentId: z.uuid().optional(), // admins may edit someone else's
  windows: z
    .array(z.object({ weekday: z.number().int().min(0).max(6), start: z.string().regex(/^\d{2}:\d{2}$/), end: z.string().regex(/^\d{2}:\d{2}$/) }))
    .max(40),
});

/** Agent follow-up on a request: next step, or a reply email written from a template. */
export const leadReplySchema = z.object({
  subject: z.string().trim().min(2).max(160),
  body: z.string().trim().min(5).max(5000),
});

export const userUpdateSchema = z.object({
  role: z.enum(["admin", "agent", "tenant", "owner"]).optional(),
  cityId: z.string().nullable().optional(),
  fullName: z.string().trim().min(2).max(120).optional(),
  languages: z.array(z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/)).max(8).optional(),
});

export const imageUpdateSchema = z.object({
  cover: z.boolean().optional(), // move this photo to the front
  alt: localized.partial().optional(),
});
