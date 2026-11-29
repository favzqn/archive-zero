import { Suspense } from "react";
import { notFound } from "next/navigation";
import { exhibitBySlug, exhibits } from "@/content/exhibits";
import { WorkstationApp } from "@/components/workstation/workstation-app";

export function generateStaticParams() {
  return exhibits.map((e) => ({ slug: e.slug }));
}

/* URL params are awaited inside Suspense so the route's shell stays
   instant-nav friendly (Next 16 PPR: URL data outside Suspense blocks). */
export default function WorkstationPage({
  params,
}: PageProps<"/exhibits/[slug]/workstation">) {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center bg-background font-mono text-xs text-muted">
          preparing workstation…
        </div>
      }
    >
      <WorkstationRoute params={params} />
    </Suspense>
  );
}

async function WorkstationRoute({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const exhibit = exhibitBySlug(slug);
  if (!exhibit) notFound();
  return <WorkstationApp exhibit={exhibit} />;
}

