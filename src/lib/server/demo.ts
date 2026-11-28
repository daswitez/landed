import "server-only";

/** Demo accounts (created by scripts/seed-demo.mjs). Their emails never leave the server. */
export const DEMO_DOMAIN = "demo.landed.test";
export const DEMO_ACCOUNTS = {
  tenant: { email: `demo-tenant@${DEMO_DOMAIN}`, landing: "/account" },
  agent: { email: `demo-agent@${DEMO_DOMAIN}`, landing: "/panel" },
  admin: { email: `demo-admin@${DEMO_DOMAIN}`, landing: "/panel" },
  /** Still looking for a home: no lease yet */
  searcher: { email: `lucas.martin@${DEMO_DOMAIN}`, landing: "/account" },
  /** Admin who can open everything but change nothing (every API write answers 403) */
  viewer: { email: `demo-viewer@${DEMO_DOMAIN}`, landing: "/panel" },
} as const;

export const isDemoEmail = (email: string | null | undefined) => !!email && email.toLowerCase().endsWith(`@${DEMO_DOMAIN}`);
export const isViewOnlyEmail = (email: string | null | undefined) => !!email && email.toLowerCase() === DEMO_ACCOUNTS.viewer.email;

const EMAIL_KEYS = /^(email|tenant_email|to_email|owner_email)$/;
const NAME_KEYS = /^(full_name|tenant_name|name)$/;
const PHONE_KEYS = /^phone$/;

const maskEmail = (e: string) => {
  const [user, domain = ""] = e.split("@");
  return `${user.slice(0, 1)}•••@${domain.slice(0, 1)}•••`;
};

/**
 * The demo is public: anyone can sign in as the demo admin. Real people's details (anything that
 * isn't @demo.landed.test) are masked for demo viewers; demo data stays fully visible.
 * Works on any JSON-like value: a record is "real" when one of its email fields isn't a demo one.
 */
export function scrubForDemo<T>(value: T, hiddenLabel = "•••"): T {
  const walk = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(walk);
    if (!v || typeof v !== "object") return v;
    const o = v as Record<string, unknown>;
    const emails = Object.entries(o).filter(([k, x]) => EMAIL_KEYS.test(k) && typeof x === "string" && x);
    const real = emails.some(([, x]) => !isDemoEmail(x as string));
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(o)) {
      if (real && EMAIL_KEYS.test(k) && typeof x === "string" && x && !isDemoEmail(x)) out[k] = maskEmail(x);
      else if (real && PHONE_KEYS.test(k) && typeof x === "string" && x) out[k] = "+•• ••• ••• •••";
      else if (real && NAME_KEYS.test(k) && typeof x === "string" && x) out[k] = `${x.trim().slice(0, 1)}. ${hiddenLabel}`;
      else if (real && (k === "html" || k === "transcript" || k === "notes" || k === "message" || k === "preferred_times")) out[k] = k === "transcript" ? [] : null;
      else out[k] = walk(x);
    }
    return out;
  };
  return walk(value) as T;
}
