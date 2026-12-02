import { notFound } from "next/navigation";
import { CurriculumNav } from "@/components/navigation/CurriculumNav";
import { getModule, modules, navChapters, navModules } from "@/lib/curriculum";

export const dynamicParams = false;
export const generateStaticParams = () => modules.map((m) => ({ module: m.slug }));

export default async function ModuleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ module: string }>;
}) {
  const { module: slug } = await params;
  const m = getModule(slug);
  if (!m) notFound();
  const all = navModules();
  const nav = all.find((x) => x.slug === slug)!;

  return (
    <div className="mx-auto flex max-w-[1600px]">
      <CurriculumNav module={{ ...nav, title: m.title }} modules={all} chapters={navChapters(m)} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
