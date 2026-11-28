import "server-only";
import { env } from "./env";

type Lang = "en" | "pt" | "es";
const L = (lang: string | null | undefined): Lang => (lang === "pt" || lang === "es" ? lang : "en");
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Minimal branded layout with inline styles (email clients ignore stylesheets). */
function layout(title: string, body: string, cta?: { label: string; href: string }) {
  return `<!doctype html><html><body style="margin:0;background:#f6f3ee;font-family:Arial,Helvetica,sans-serif;color:#1b1d1f">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#ffffff;border-radius:20px;padding:32px">
<tr><td style="font-size:20px;font-weight:700;letter-spacing:-0.02em;padding-bottom:24px">Landed</td></tr>
<tr><td style="font-size:22px;line-height:28px;font-weight:600;padding-bottom:12px">${esc(title)}</td></tr>
<tr><td style="font-size:15px;line-height:23px;color:#3a3d40">${body}</td></tr>
${cta ? `<tr><td style="padding-top:24px"><a href="${cta.href}" style="display:inline-block;background:#1b1d1f;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 22px;border-radius:999px">${esc(cta.label)}</a></td></tr>` : ""}
</table>
<p style="font-size:12px;color:#6b6f73;margin:16px 0 0">Landed · Lisboa · Porto</p>
</td></tr></table></body></html>`;
}

const rows = (items: [string, string | null | undefined][]) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:12px">${items
    .filter(([, v]) => v)
    .map(([k, v]) => `<tr><td style="color:#6b6f73;padding:3px 16px 3px 0;font-size:14px">${esc(k)}</td><td style="font-size:14px">${esc(String(v))}</td></tr>`)
    .join("")}</table>`;

const panel = (lang: Lang, path = "") => `${env.siteUrl}/${lang}/panel${path}`;

// ---------- To the person who wrote ----------
const LEAD_RECEIVED = {
  es: { subject: "Recibimos tu solicitud", title: "Gracias, {name}", body: "Recibimos tu mensaje{home}. {agent} te escribe normalmente en menos de 24 horas. No se reserva ni se cobra nada hasta que tú confirmes." },
  en: { subject: "We got your request", title: "Thanks, {name}", body: "We received your message{home}. {agent} usually writes back within 24 hours. Nothing is booked or charged until you confirm." },
  pt: { subject: "Recebemos o teu pedido", title: "Obrigado, {name}", body: "Recebemos a tua mensagem{home}. {agent} responde normalmente em menos de 24 horas. Nada é reservado nem cobrado até confirmares." },
};
export function leadReceived(o: { lang: string; name: string; agent: string; homeTitle?: string | null }) {
  const lang = L(o.lang);
  const t = LEAD_RECEIVED[lang];
  const home = o.homeTitle ? { es: ` sobre «${o.homeTitle}»`, en: ` about “${o.homeTitle}”`, pt: ` sobre «${o.homeTitle}»` }[lang] : "";
  return {
    subject: t.subject,
    html: layout(t.title.replace("{name}", o.name), esc(t.body.replace("{home}", home).replace("{agent}", o.agent))),
  };
}

// ---------- To the agent ----------
const INTENT = {
  es: { visit: "Visita", apply: "Aplicación", ask: "Pregunta", contact: "Contacto", assistant: "Asistente" },
  en: { visit: "Visit", apply: "Application", ask: "Question", contact: "Contact", assistant: "Assistant" },
  pt: { visit: "Visita", apply: "Candidatura", ask: "Pergunta", contact: "Contacto", assistant: "Assistente" },
};
export function leadToAgent(o: {
  lang: string;
  intent: keyof (typeof INTENT)["en"];
  name: string;
  email: string;
  homeTitle?: string | null;
  message?: string | null;
  times?: string | null;
  moveIn?: string | null;
}) {
  const lang = L(o.lang);
  const kind = INTENT[lang][o.intent];
  const head = { es: "Nueva solicitud", en: "New request", pt: "Novo pedido" }[lang];
  const k = {
    es: ["Persona", "Email", "Piso", "Horario", "Entrada", "Mensaje", "Abrir la bandeja"],
    en: ["Person", "Email", "Home", "Times", "Move-in", "Message", "Open the inbox"],
    pt: ["Pessoa", "Email", "Casa", "Horário", "Entrada", "Mensagem", "Abrir a caixa"],
  }[lang];
  return {
    subject: `${head}: ${kind} · ${o.name}${o.homeTitle ? ` · ${o.homeTitle}` : ""}`,
    html: layout(
      `${head}: ${kind}`,
      rows([[k[0], o.name], [k[1], o.email], [k[2], o.homeTitle], [k[3], o.times], [k[4], o.moveIn], [k[5], o.message]]),
      { label: k[6], href: panel(lang) },
    ),
  };
}

export function ownerRequestToAgents(o: { lang: string; name: string; email: string; city: string; address: string; type: string }) {
  const lang = L(o.lang);
  const t = {
    es: ["Nuevo propietario", "quiere alquilar su casa", "Ciudad", "Dirección", "Tipo", "Email", "Ver propietarios"],
    en: ["New owner", "wants to rent out their home", "City", "Address", "Type", "Email", "See owners"],
    pt: ["Novo proprietário", "quer arrendar a casa", "Cidade", "Morada", "Tipo", "Email", "Ver proprietários"],
  }[lang];
  return {
    subject: `${t[0]}: ${o.name} · ${o.city}`,
    html: layout(`${t[0]}: ${o.name}`, `${esc(o.name)} ${t[1]}.${rows([[t[2], o.city], [t[3], o.address], [t[4], o.type], [t[5], o.email]])}`, {
      label: t[6],
      href: panel(lang, "/requests"),
    }),
  };
}

// ---------- Video visits ----------
const fmtWhen = (iso: string, lang: Lang, tz?: string | null) => {
  try {
    return new Intl.DateTimeFormat({ es: "es-ES", en: "en-GB", pt: "pt-PT" }[lang], {
      // Explicit fields: dateStyle/timeStyle can't be combined with timeZoneName (it throws)
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: tz || "Europe/Lisbon",
      timeZoneName: "short",
    }).format(new Date(iso));
  } catch {
    return new Date(iso).toUTCString();
  }
};

export function visitScheduled(o: { lang: string; name: string; agent: string; homeTitle?: string | null; startsAt: string; tz?: string | null; minutes: number; url: string; calendarUrl?: string; rescheduled?: boolean }) {
  const lang = L(o.lang);
  const when = fmtWhen(o.startsAt, lang, o.tz);
  const t = {
    es: ["Tu visita por video está agendada", `Hola, ${o.name}. ${o.agent} te enseña ${o.homeTitle ? `«${o.homeTitle}»` : "el piso"} en directo.`, "Cuándo", "Duración", `${o.minutes} min`, "Entrar a la videollamada"],
    en: ["Your video visit is booked", `Hi ${o.name}. ${o.agent} will show you ${o.homeTitle ? `“${o.homeTitle}”` : "the home"} live.`, "When", "Length", `${o.minutes} min`, "Join the video call"],
    pt: ["A tua visita por vídeo está marcada", `Olá, ${o.name}. ${o.agent} mostra-te ${o.homeTitle ? `«${o.homeTitle}»` : "a casa"} em direto.`, "Quando", "Duração", `${o.minutes} min`, "Entrar na videochamada"],
  }[lang];
  const cal = { es: "Añadir a Google Calendar (también va adjunta la invitación)", en: "Add to Google Calendar (the invite is attached too)", pt: "Adicionar ao Google Calendar (o convite também vai em anexo)" }[lang];
  const title = o.rescheduled ? { es: "Tu visita cambió de hora", en: "Your visit has a new time", pt: "A tua visita mudou de hora" }[lang] : t[0];
  return {
    subject: `${title} · ${when}`,
    html: layout(title, `${esc(t[1])}${rows([[t[2], when], [t[3], t[4]]])}${o.calendarUrl ? `<p style="margin-top:12px"><a href="${o.calendarUrl}">${esc(cal)}</a></p>` : ""}`, { label: t[5], href: o.url }),
  };
}

/** Reminder before a visit: 24 hours or 1 hour ahead. */
export function visitReminder(o: { lang: string; name: string; agent: string; homeTitle?: string | null; startsAt: string; tz?: string | null; url: string; soon: boolean }) {
  const lang = L(o.lang);
  const when = fmtWhen(o.startsAt, lang, o.tz);
  const t = {
    es: [o.soon ? "Tu visita empieza en 1 hora" : "Mañana tienes tu visita por video", `Hola, ${o.name}. ${o.agent} te espera en la videollamada${o.homeTitle ? ` para ver «${o.homeTitle}»` : ""}. Si no puedes, responde a este email y buscamos otra hora.`, "Cuándo", "Entrar a la videollamada"],
    en: [o.soon ? "Your visit starts in 1 hour" : "Your video visit is tomorrow", `Hi ${o.name}. ${o.agent} will meet you on the video call${o.homeTitle ? ` to see “${o.homeTitle}”` : ""}. If you can't make it, reply to this email and we'll find another time.`, "When", "Join the video call"],
    pt: [o.soon ? "A tua visita começa daqui a 1 hora" : "Amanhã tens a tua visita por vídeo", `Olá, ${o.name}. ${o.agent} espera-te na videochamada${o.homeTitle ? ` para ver «${o.homeTitle}»` : ""}. Se não puderes, responde a este email e procuramos outra hora.`, "Quando", "Entrar na videochamada"],
  }[lang];
  return { subject: `${t[0]} · ${when}`, html: layout(t[0], `${esc(t[1])}${rows([[t[2], when]])}`, { label: t[3], href: o.url }) };
}

/** A reply written by the agent in the panel (from a template, edited). Plain text → paragraphs. */
export function agentReply(o: { lang: string; subject: string; body: string; agent: string }) {
  const html = o.body
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 12px">${esc(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
  return { subject: o.subject, html: layout(o.subject, `${html}<p style="margin:16px 0 0;color:#6b6f73">${esc(o.agent)} · Landed</p>`) };
}

export function visitToAgent(o: { lang: string; tenant: string; homeTitle?: string | null; startsAt: string; minutes: number; url: string }) {
  const lang = L(o.lang);
  const when = fmtWhen(o.startsAt, lang, "Europe/Lisbon");
  const t = {
    es: ["Visita agendada", "Con", "Piso", "Cuándo (Lisboa)", "Abrir la agenda"],
    en: ["Visit booked", "With", "Home", "When (Lisbon)", "Open the agenda"],
    pt: ["Visita marcada", "Com", "Casa", "Quando (Lisboa)", "Abrir a agenda"],
  }[lang];
  return {
    subject: `${t[0]}: ${o.tenant} · ${when}`,
    html: layout(`${t[0]}: ${o.tenant}`, `${rows([[t[1], o.tenant], [t[2], o.homeTitle], [t[3], `${when} · ${o.minutes} min`]])}<p style="margin-top:12px"><a href="${o.url}">${esc(o.url)}</a></p>`, {
      label: t[4],
      href: panel(lang, "/agenda"),
    }),
  };
}

export function visitChangeToAgent(o: { lang: string; tenant: string; action: "cancel" | "reschedule"; message?: string; homeTitle?: string | null; startsAt: string }) {
  const lang = L(o.lang);
  const when = fmtWhen(o.startsAt, lang, "Europe/Lisbon");
  const t = {
    es: { cancel: "canceló su visita", reschedule: "pide otra hora para su visita", rows: ["Piso", "Era (Lisboa)", "Mensaje"], cta: "Abrir la bandeja" },
    en: { cancel: "cancelled their visit", reschedule: "asks for another time for their visit", rows: ["Home", "Was (Lisbon)", "Message"], cta: "Open the inbox" },
    pt: { cancel: "cancelou a visita", reschedule: "pede outra hora para a visita", rows: ["Casa", "Era (Lisboa)", "Mensagem"], cta: "Abrir a caixa" },
  }[lang];
  const title = `${o.tenant} ${t[o.action]}`;
  return {
    subject: title,
    html: layout(title, rows([[t.rows[0], o.homeTitle], [t.rows[1], when], [t.rows[2], o.message]]), { label: t.cta, href: panel(lang, "") }),
  };
}

// ---------- Property review ----------
export function propertyReviewed(o: { lang: string; homeTitle: string; approved: boolean; id: string }) {
  const lang = L(o.lang);
  const t = o.approved
    ? { es: ["Tu piso ya está publicado", "Ya aparece en la web."], en: ["Your home is live", "It now shows on the website."], pt: ["A tua casa já está publicada", "Já aparece no site."] }[lang]
    : { es: ["Tu piso necesita cambios", "Un admin lo devolvió a borrador. Revísalo y vuelve a enviarlo."], en: ["Your home needs changes", "An admin sent it back to draft. Review it and send it again."], pt: ["A tua casa precisa de alterações", "Um admin devolveu-a a rascunho. Revê-a e volta a enviá-la."] }[lang];
  return {
    subject: `${t[0]}: ${o.homeTitle}`,
    html: layout(t[0], `<strong>${esc(o.homeTitle)}</strong><br>${esc(t[1])}`, { label: "Panel", href: panel(lang, `/properties/${o.id}`) }),
  };
}

// ---------- Team invite ----------
export function agentInvite(o: { lang: string; name: string; inviter: string; role: "agent" | "admin"; url: string }) {
  const lang = L(o.lang);
  const role = { agent: { es: "agente", en: "agent", pt: "agente" }, admin: { es: "admin", en: "admin", pt: "admin" } }[o.role][lang];
  const t = {
    es: [`Te invitaron a Landed como ${role}`, `Hola, ${o.name}. ${o.inviter} te dio acceso al panel de Landed. Elige tu contraseña para entrar.`, "Elegir contraseña"],
    en: [`You're invited to Landed as ${role}`, `Hi ${o.name}. ${o.inviter} gave you access to the Landed panel. Choose your password to get in.`, "Choose a password"],
    pt: [`Foste convidado para a Landed como ${role}`, `Olá, ${o.name}. ${o.inviter} deu-te acesso ao painel da Landed. Escolhe a tua palavra-passe para entrar.`, "Escolher palavra-passe"],
  }[lang];
  return { subject: t[0], html: layout(t[0], esc(t[1]), { label: t[2], href: o.url }) };
}

// ---------- Visit cancelled ----------
export function visitCancelled(o: { lang: string; name: string; homeTitle?: string | null; startsAt: string; tz?: string | null }) {
  const lang = L(o.lang);
  const when = fmtWhen(o.startsAt, lang, o.tz);
  const t = {
    es: ["Tu visita por video se canceló", `Hola, ${o.name}. La visita${o.homeTitle ? ` a «${o.homeTitle}»` : ""} del ${when} se canceló. Responde a este correo o escríbenos y la movemos a otro día.`, "Ver más pisos"],
    en: ["Your video visit was cancelled", `Hi ${o.name}. The visit${o.homeTitle ? ` to “${o.homeTitle}”` : ""} on ${when} was cancelled. Reply to this email or write to us and we'll move it to another day.`, "See more homes"],
    pt: ["A tua visita por vídeo foi cancelada", `Olá, ${o.name}. A visita${o.homeTitle ? ` a «${o.homeTitle}»` : ""} de ${when} foi cancelada. Responde a este email ou escreve-nos e mudamos para outro dia.`, "Ver mais casas"],
  }[lang];
  return { subject: t[0], html: layout(t[0], esc(t[1]), { label: t[2], href: `${env.siteUrl}/${lang}/apartments` }) };
}

// ---------- Search alert ----------
export function searchAlert(o: { lang: string; label: string; homeTitle: string; total: number; slug: string; image: string }) {
  const lang = L(o.lang);
  const price = new Intl.NumberFormat({ es: "es-ES", en: "en-GB", pt: "pt-PT" }[lang], { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(o.total);
  const t = {
    es: ["Nuevo piso para tu búsqueda", `Acaba de publicarse un piso que encaja con «${o.label}».`, "Ver el piso", "al mes, todo incluido"],
    en: ["A new home for your search", `A home that fits “${o.label}” was just published.`, "See the home", "per month, all included"],
    pt: ["Nova casa para a tua pesquisa", `Acabou de ser publicada uma casa que encaixa em «${o.label}».`, "Ver a casa", "por mês, tudo incluído"],
  }[lang];
  const img = o.image.startsWith("http") ? `<img src="${o.image}" alt="" width="496" style="width:100%;max-width:496px;border-radius:14px;margin:16px 0 8px">` : "";
  return {
    subject: `${t[0]}: ${o.homeTitle}`,
    html: layout(t[0], `${esc(t[1])}${img}<p style="margin:8px 0 0;font-size:17px;font-weight:600">${esc(o.homeTitle)}</p><p style="margin:4px 0 0">${esc(price)} ${esc(t[3])}</p>`, {
      label: t[2],
      href: `${env.siteUrl}/${lang}/apartments/${o.slug}`,
    }),
  };
}
