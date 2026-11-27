/** Reply templates for agents, in the language of the person who wrote. Editable before sending. */
export type ReplyTemplateId = "first" | "documents" | "visit" | "unavailable";
type Vars = { name: string; agent: string; home: string | null; link: string | null; docs: string };

const T: Record<"es" | "en" | "pt", Record<ReplyTemplateId, (v: Vars) => { subject: string; body: string }>> = {
  es: {
    first: (v) => ({
      subject: v.home ? `Sobre «${v.home}»` : "Tu búsqueda en Landed",
      body: `Hola, ${v.name}:\n\nGracias por escribirnos. Soy ${v.agent}, ${v.home ? `visité «${v.home}» en persona y` : "y"} te acompaño en todo el proceso.\n\n¿Me cuentas tu fecha de entrada, cuántos meses te quedarías y tu situación (trabajo, freelance o estudios)? Con eso te digo qué documentos hacen falta.\n\nUn saludo,`,
    }),
    documents: (v) => ({
      subject: "Documentos para tu solicitud",
      body: `Hola, ${v.name}:\n\nPara presentar tu solicitud al propietario necesito:\n${v.docs}\n\nPuedes subirlos desde «Tu cuenta» en Landed (solo los vemos el equipo y tú) o enviármelos respondiendo a este email.\n\nUn saludo,`,
    }),
    visit: (v) => ({
      subject: v.home ? `Visita por video de «${v.home}»` : "Visita por video",
      body: `Hola, ${v.name}:\n\nTe enseño el piso en directo por video, unos 30 minutos, y ves todo lo que quieras.${v.link ? `\n\nElige la hora que mejor te venga aquí (en tu zona horaria): ${v.link}` : "\n\n¿Qué días y horas te vienen bien?"}\n\nUn saludo,`,
    }),
    unavailable: (v) => ({
      subject: v.home ? `«${v.home}» ya no está disponible` : "Sobre tu solicitud",
      body: `Hola, ${v.name}:\n\nLo siento: ${v.home ? `«${v.home}»` : "ese piso"} ya no está disponible para tus fechas. Si me dices tu presupuesto y la zona, te propongo dos o tres parecidos esta semana.\n\nUn saludo,`,
    }),
  },
  en: {
    first: (v) => ({
      subject: v.home ? `About “${v.home}”` : "Your search with Landed",
      body: `Hi ${v.name},\n\nThanks for writing. I'm ${v.agent}; ${v.home ? `I visited “${v.home}” in person and ` : ""}I'll help you through the whole process.\n\nCould you tell me your move-in date, how many months you'd stay, and your situation (employed, freelance or student)? Then I'll tell you which documents we need.\n\nBest,`,
    }),
    documents: (v) => ({
      subject: "Documents for your application",
      body: `Hi ${v.name},\n\nTo send your application to the owner I need:\n${v.docs}\n\nYou can upload them in "Your account" on Landed (only you and our team see them) or reply to this email with them.\n\nBest,`,
    }),
    visit: (v) => ({
      subject: v.home ? `Video visit of “${v.home}”` : "Video visit",
      body: `Hi ${v.name},\n\nI'll show you the home live on a video call, about 30 minutes, and you can see anything you like.${v.link ? `\n\nPick the time that suits you here (in your time zone): ${v.link}` : "\n\nWhich days and times suit you?"}\n\nBest,`,
    }),
    unavailable: (v) => ({
      subject: v.home ? `“${v.home}” is no longer available` : "About your request",
      body: `Hi ${v.name},\n\nI'm sorry: ${v.home ? `“${v.home}”` : "that home"} is no longer available for your dates. If you tell me your budget and area, I'll send you two or three similar ones this week.\n\nBest,`,
    }),
  },
  pt: {
    first: (v) => ({
      subject: v.home ? `Sobre «${v.home}»` : "A tua procura na Landed",
      body: `Olá, ${v.name}:\n\nObrigado por nos escreveres. Sou ${v.agent}, ${v.home ? `visitei «${v.home}» pessoalmente e ` : ""}acompanho-te em todo o processo.\n\nPodes dizer-me a data de entrada, quantos meses ficarias e a tua situação (contrato, freelance ou estudante)? Assim digo-te que documentos são precisos.\n\nCumprimentos,`,
    }),
    documents: (v) => ({
      subject: "Documentos para a tua candidatura",
      body: `Olá, ${v.name}:\n\nPara apresentar a tua candidatura ao proprietário preciso de:\n${v.docs}\n\nPodes carregá-los em «A tua conta» na Landed (só tu e a equipa os vemos) ou enviá-los em resposta a este email.\n\nCumprimentos,`,
    }),
    visit: (v) => ({
      subject: v.home ? `Visita por vídeo de «${v.home}»` : "Visita por vídeo",
      body: `Olá, ${v.name}:\n\nMostro-te a casa em direto por videochamada, cerca de 30 minutos, e vês tudo o que quiseres.${v.link ? `\n\nEscolhe a hora que te dá mais jeito aqui (no teu fuso horário): ${v.link}` : "\n\nQue dias e horas te dão jeito?"}\n\nCumprimentos,`,
    }),
    unavailable: (v) => ({
      subject: v.home ? `«${v.home}» já não está disponível` : "Sobre o teu pedido",
      body: `Olá, ${v.name}:\n\nLamento: ${v.home ? `«${v.home}»` : "essa casa"} já não está disponível para as tuas datas. Se me disseres o orçamento e a zona, proponho-te duas ou três parecidas esta semana.\n\nCumprimentos,`,
    }),
  },
};

export function replyTemplate(lang: string, id: ReplyTemplateId, v: Vars) {
  const l = lang === "pt" || lang === "es" ? lang : "en";
  return T[l][id](v);
}
