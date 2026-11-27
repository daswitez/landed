import type { Locale } from "@/i18n/config";

/**
 * Privacy policy and terms — DRAFT. Written to match how the product works today
 * (no payments on Landed, agents answer leads, Supabase in the EU, DeepSeek for the assistant).
 * Must be reviewed by a lawyer before launch; the pages show a visible "draft" notice.
 */
type Doc = { title: string; intro: string; sections: { h: string; p: string[] }[] };
export const LEGAL_UPDATED = "2026-11-29";

export const legal: Record<"privacy" | "terms", Record<Locale, Doc>> = {
  privacy: {
    es: {
      title: "Política de privacidad",
      intro: "Esta política explica qué datos recoge Landed, para qué y qué derechos tienes. Solo pedimos lo necesario para ayudarte a alquilar una casa.",
      sections: [
        { h: "Quién trata tus datos", p: ["Landed (Lisboa, Portugal) es responsable del tratamiento. Puedes escribirnos desde la página de contacto para cualquier cuestión de privacidad."] },
        { h: "Qué datos recogemos", p: ["Los que nos das: nombre, email, teléfono, fechas, presupuesto, situación (con contrato, por tu cuenta o estudiante) y tus mensajes.", "Nunca pedimos nacionalidad, edad, situación familiar ni números de documento en la web."] },
        { h: "Para qué los usamos", p: ["Para responderte, organizar visitas por video, preparar tu solicitud con el propietario y mantener tu cuenta y tus casas guardadas. La base legal es tu consentimiento y las medidas precontractuales que nos pides."] },
        { h: "Con quién los compartimos", p: ["Con el agente de Landed que gestiona tu solicitud y, cuando avances, con el propietario de la casa.", "Proveedores que nos dan servicio: alojamiento de datos (Supabase, en la Unión Europea), mapas y tiempos de trayecto (TravelTime, OpenFreeMap) y el asistente de IA (DeepSeek), que solo recibe lo que escribes en el chat."] },
        { h: "Cuánto tiempo los guardamos", p: ["Mientras tengas cuenta o mientras tu solicitud esté abierta, y después el tiempo que exija la ley. Puedes pedir que los borremos antes."] },
        { h: "Tus derechos", p: ["Puedes acceder, corregir, borrar, limitar u oponerte al uso de tus datos, y pedir una copia. También puedes reclamar ante la CNPD (Comissão Nacional de Proteção de Dados)."] },
        { h: "Cookies", p: ["Solo usamos las cookies necesarias para mantener tu sesión. No usamos cookies de publicidad ni de seguimiento."] },
      ],
    },
    en: {
      title: "Privacy policy",
      intro: "This policy explains what data Landed collects, why, and what your rights are. We only ask for what we need to help you rent a home.",
      sections: [
        { h: "Who handles your data", p: ["Landed (Lisbon, Portugal) is the data controller. Write to us from the contact page about anything related to privacy."] },
        { h: "What we collect", p: ["What you give us: name, email, phone, dates, budget, situation (employed, freelance or student) and your messages.", "We never ask for your nationality, age, family situation or ID numbers on the website."] },
        { h: "Why we use it", p: ["To reply to you, arrange video visits, prepare your application with the owner, and keep your account and saved homes. The legal basis is your consent and the pre-contract steps you ask us to take."] },
        { h: "Who we share it with", p: ["The Landed agent handling your request and, when you move forward, the owner of the home.", "Service providers: data hosting (Supabase, in the European Union), maps and travel times (TravelTime, OpenFreeMap) and the AI assistant (DeepSeek), which only receives what you type in the chat."] },
        { h: "How long we keep it", p: ["While you have an account or your request is open, and afterwards for as long as the law requires. You can ask us to delete it sooner."] },
        { h: "Your rights", p: ["You can access, correct, delete, restrict or object to the use of your data, and ask for a copy. You can also complain to the CNPD (Comissão Nacional de Proteção de Dados)."] },
        { h: "Cookies", p: ["We only use the cookies needed to keep you signed in. No advertising or tracking cookies."] },
      ],
    },
    pt: {
      title: "Política de privacidade",
      intro: "Esta política explica que dados a Landed recolhe, para quê e quais são os teus direitos. Só pedimos o necessário para te ajudar a arrendar uma casa.",
      sections: [
        { h: "Quem trata os teus dados", p: ["A Landed (Lisboa, Portugal) é a responsável pelo tratamento. Escreve-nos a partir da página de contacto para qualquer questão de privacidade."] },
        { h: "Que dados recolhemos", p: ["Os que nos dás: nome, email, telefone, datas, orçamento, situação (com contrato, por conta própria ou estudante) e as tuas mensagens.", "Nunca pedimos nacionalidade, idade, situação familiar nem números de documento no site."] },
        { h: "Para que os usamos", p: ["Para te responder, marcar visitas por vídeo, preparar a tua candidatura junto do proprietário e manter a tua conta e as casas guardadas. A base legal é o teu consentimento e as diligências pré-contratuais que nos pedes."] },
        { h: "Com quem os partilhamos", p: ["Com o agente da Landed que trata do teu pedido e, quando avançares, com o proprietário da casa.", "Prestadores de serviços: alojamento de dados (Supabase, na União Europeia), mapas e tempos de deslocação (TravelTime, OpenFreeMap) e o assistente de IA (DeepSeek), que só recebe o que escreves no chat."] },
        { h: "Durante quanto tempo os guardamos", p: ["Enquanto tiveres conta ou o teu pedido estiver aberto e, depois, o tempo que a lei exigir. Podes pedir que os apaguemos antes."] },
        { h: "Os teus direitos", p: ["Podes aceder, corrigir, apagar, limitar ou opor-te ao uso dos teus dados e pedir uma cópia. Podes também apresentar reclamação à CNPD (Comissão Nacional de Proteção de Dados)."] },
        { h: "Cookies", p: ["Só usamos os cookies necessários para manter a tua sessão. Não usamos cookies de publicidade nem de seguimento."] },
      ],
    },
  },
  terms: {
    es: {
      title: "Términos de uso",
      intro: "Estos términos regulan el uso de la web de Landed. Al usarla, los aceptas.",
      sections: [
        { h: "Qué hace Landed", p: ["Landed publica casas amuebladas en Lisboa y Oporto que un agente ha visitado en persona, y te pone en contacto con ese agente. Landed no es parte del contrato de alquiler, que se firma entre el inquilino y el propietario."] },
        { h: "Precios e información", p: ["El precio publicado es el total al mes en euros (alquiler, gastos e internet). Las conversiones a otras monedas son solo estimaciones.", "Hacemos lo posible para que fotos, descripciones y disponibilidad sean correctas, pero el agente confirma todo antes de que firmes."] },
        { h: "Sin pagos en la web", p: ["En Landed no se paga nada. El contrato y los pagos se gestionan después, fuera de la web, con nuestro socio de firma."] },
        { h: "Tu cuenta", p: ["Eres responsable de que tus datos sean ciertos y de mantener tu contraseña segura. Podemos suspender cuentas que hagan un uso abusivo."] },
        { h: "Asistente de IA", p: ["El asistente recoge información para el agente. Sus respuestas pueden contener errores y no reservan, aprueban ni prometen nada."] },
        { h: "Ley aplicable", p: ["Se aplica la ley portuguesa, sin perjuicio de los derechos que te reconozca la ley de tu país como consumidor."] },
      ],
    },
    en: {
      title: "Terms of use",
      intro: "These terms govern the use of the Landed website. By using it, you accept them.",
      sections: [
        { h: "What Landed does", p: ["Landed lists furnished homes in Lisboa and Porto that an agent has visited in person, and puts you in touch with that agent. Landed is not a party to the rental contract, which is signed between tenant and owner."] },
        { h: "Prices and information", p: ["The listed price is the total per month in euros (rent, bills and internet). Conversions to other currencies are estimates only.", "We do our best to keep photos, descriptions and availability accurate, but the agent confirms everything before you sign."] },
        { h: "No payments on the website", p: ["Nothing is paid on Landed. The contract and payments are handled later, outside the website, with our signing partner."] },
        { h: "Your account", p: ["You're responsible for keeping your details accurate and your password safe. We may suspend accounts that are abused."] },
        { h: "AI assistant", p: ["The assistant collects information for the agent. Its replies may contain mistakes and don't book, approve or promise anything."] },
        { h: "Governing law", p: ["Portuguese law applies, without affecting the rights your own country's law gives you as a consumer."] },
      ],
    },
    pt: {
      title: "Termos de utilização",
      intro: "Estes termos regulam a utilização do site da Landed. Ao usá-lo, aceita-los.",
      sections: [
        { h: "O que faz a Landed", p: ["A Landed publica casas mobiladas em Lisboa e no Porto que um agente visitou pessoalmente e põe-te em contacto com esse agente. A Landed não é parte do contrato de arrendamento, que é assinado entre inquilino e proprietário."] },
        { h: "Preços e informação", p: ["O preço publicado é o total por mês em euros (renda, despesas e internet). As conversões para outras moedas são apenas estimativas.", "Fazemos o possível para que fotos, descrições e disponibilidade estejam corretas, mas o agente confirma tudo antes de assinares."] },
        { h: "Sem pagamentos no site", p: ["Na Landed não se paga nada. O contrato e os pagamentos são tratados depois, fora do site, com o nosso parceiro de assinatura."] },
        { h: "A tua conta", p: ["És responsável por manter os teus dados corretos e a tua palavra-passe segura. Podemos suspender contas usadas de forma abusiva."] },
        { h: "Assistente de IA", p: ["O assistente recolhe informação para o agente. As respostas podem conter erros e não reservam, aprovam nem prometem nada."] },
        { h: "Lei aplicável", p: ["Aplica-se a lei portuguesa, sem prejuízo dos direitos que a lei do teu país te reconheça enquanto consumidor."] },
      ],
    },
  },
};
