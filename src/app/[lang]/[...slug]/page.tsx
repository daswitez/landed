import { notFound } from "next/navigation";

// Any /xx/unknown-path: show the localized 404 (app/[lang]/not-found.tsx) inside the site layout.
export default function UnknownPage() {
  notFound();
}
