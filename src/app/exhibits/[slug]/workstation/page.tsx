import { notFound } from "next/navigation";
import { exhibitBySlug, exhibits } from "@/content/exhibits";
import { WorkstationApp } from "@/components/workstation/workstation-app";

export function generateStaticParams() {
  return exhibits.map((e) => ({ slug: e.slug }));
}

export default async function WorkstationPage({
  params,
}: PageProps<"/exhibits/[slug]/workstation">) {
  const { slug } = await params;
  const exhibit = exhibitBySlug(slug);
  if (!exhibit) notFound();
  return <WorkstationApp exhibit={exhibit} />;
}
