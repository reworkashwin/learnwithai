import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { VIZ_CATALOG, vizInfo } from "@/components/visualizations/catalog";
import { Viz } from "@/components/visualizations/Viz";
import { Breadcrumb } from "@/components/navigation/Breadcrumb";
import { getLesson, isPublished, lessonHref } from "@/lib/curriculum";

export const dynamicParams = false;
export const generateStaticParams = () => VIZ_CATALOG.map((v) => ({ viz: v.id }));

type Params = { params: Promise<{ viz: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const v = vizInfo((await params).viz);
  return { title: v ? `${v.title} · Playground` : "Playground" };
}

export default async function VizPage({ params }: Params) {
  const v = vizInfo((await params).viz);
  if (!v) notFound();
  const lesson = v.lesson ? getLesson(v.lesson) : undefined;
  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-8">
      <Breadcrumb items={[{ label: "Playground", href: "/playground/" }, { label: v.title }]} />
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">{v.title}</h1>
      <p className="mt-2 max-w-3xl text-muted">{v.summary}</p>
      {lesson && isPublished(lesson.status) && (
        <p className="mt-2 text-sm">
          Explained step by step in{" "}
          <Link href={lessonHref(lesson)} className="font-medium text-accent">
            {lesson.title}
          </Link>
          .
        </p>
      )}
      <div className="mt-6">
        <Viz id={v.id} />
      </div>
    </main>
  );
}
