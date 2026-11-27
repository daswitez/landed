"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { RotateCw } from "lucide-react";

const COPY = {
  es: { title: "Algo falló al cargar esta página", body: "No es culpa tuya. Vuelve a intentarlo; si sigue pasando, escríbenos y lo revisamos.", retry: "Reintentar", home: "Ir al inicio", code: "Código" },
  en: { title: "Something went wrong loading this page", body: "It's not you. Try again; if it keeps happening, write to us and we'll look into it.", retry: "Try again", home: "Go home", code: "Code" },
  pt: { title: "Algo falhou ao carregar esta página", body: "Não é culpa tua. Tenta de novo; se continuar, escreve-nos e vemos o que se passa.", retry: "Tentar de novo", home: "Ir para o início", code: "Código" },
} as const;

/** Error boundary for every localized page. The digest lets us find the server log. */
export default function ErrorPage({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const seg = usePathname()?.split("/")[1];
  const lang = seg === "es" || seg === "pt" ? seg : "en";
  const t = COPY[lang];
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main id="main" className="grid min-h-[70dvh] place-items-center px-4 py-10">
      <div role="alert" className="flex w-full max-w-[520px] flex-col items-start gap-4 rounded-xl bg-surface p-6 shadow-float sm:p-10">
        <h1 className="heading-l m-0 text-balance">{t.title}</h1>
        <p className="body m-0 text-ink-muted">{t.body}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => retry()} className="ld-btn ld-btn--primary">
            <RotateCw aria-hidden strokeWidth={1.75} />
            {t.retry}
          </button>
          <Link href={`/${lang}`} className="ld-btn ld-btn--secondary">{t.home}</Link>
        </div>
        {error.digest && <p className="m-0 text-[12px] text-ink-muted">{t.code}: <code>{error.digest}</code></p>}
      </div>
    </main>
  );
}
