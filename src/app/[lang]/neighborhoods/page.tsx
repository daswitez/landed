import { redirect } from "next/navigation";

// Neighborhoods live on the homes page, next to the map and the homes in each one.
export default async function NeighborhoodsPage({ params }: PageProps<"/[lang]/neighborhoods">) {
  const { lang } = await params;
  redirect(`/${lang}/apartments#barrios`);
}
