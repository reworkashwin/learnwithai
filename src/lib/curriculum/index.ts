import data from "@/generated/curriculum.json";
import {
  statusRank,
  type CurriculumIndex,
  type IndexedChapter,
  type IndexedLesson,
  type IndexedModule,
  type LessonStatus,
} from "./schema";

export const curriculum = data as unknown as CurriculumIndex;

/**
 * Which lessons get a page. Production shows `review` and `complete`
 * (review with a badge). Development also shows `draft`.
 * See docs/CONTENT_GUIDELINES.md §10.
 */
const SHOW_DRAFTS = process.env.NODE_ENV !== "production" || process.env.SHOW_DRAFTS === "1";
export const isPublished = (s: LessonStatus) =>
  statusRank(s) >= statusRank(SHOW_DRAFTS ? "draft" : "review");

export const modules = curriculum.modules;
export const getModule = (slug: string) => modules.find((m) => m.slug === slug);
export const getChapter = (m: IndexedModule, slug: string) => m.chapters.find((c) => c.slug === slug);
export const getLesson = (path: string): IndexedLesson | undefined => curriculum.lessons[path];
export const lessonsOf = (c: IndexedChapter) => c.lessons.map((p) => curriculum.lessons[p]!);
export const moduleLessons = (m: IndexedModule) => m.chapters.flatMap(lessonsOf);

export const publishedLessons = () =>
  curriculum.lessonOrder.map((p) => curriculum.lessons[p]!).filter((l) => isPublished(l.status));

export const lessonHref = (l: Pick<IndexedLesson, "path">) => `/learn/${l.path}/`;
export const plannedHref = (l: IndexedLesson) => `/learn/${l.moduleSlug}/${l.chapterSlug}/#${l.slug}`;
export const hrefFor = (l: IndexedLesson) => (isPublished(l.status) ? lessonHref(l) : plannedHref(l));

export function neighbours(path: string) {
  const list = publishedLessons();
  const i = list.findIndex((l) => l.path === path);
  return { prev: i > 0 ? list[i - 1] : undefined, next: i >= 0 ? list[i + 1] : undefined };
}

/** Resolve a manifest reference (module, chapter or lesson path) to a link. */
export function resolveRef(ref: string): { title: string; href: string; kind: "module" | "chapter" | "lesson" } | undefined {
  const parts = ref.split("/");
  const m = getModule(parts[0]!);
  if (!m) return undefined;
  if (parts.length === 1) return { title: `${m.code} · ${m.shortTitle}`, href: `/learn/${m.slug}/`, kind: "module" };
  const c = getChapter(m, parts[1]!);
  if (!c) return undefined;
  if (parts.length === 2) return { title: c.title, href: `/learn/${m.slug}/${c.slug}/`, kind: "chapter" };
  const l = getLesson(ref);
  return l ? { title: l.title, href: hrefFor(l), kind: "lesson" } : undefined;
}

export const term = (id: string) => curriculum.glossary.find((t) => t.id === id);

/** Minimal shapes sent to client components (keep payloads small). */
export type NavLesson = { path: string; code: string; title: string; status: LessonStatus; published: boolean; depth?: string };
export type NavChapter = { code: string; slug: string; title: string; lessons: NavLesson[] };
export type NavModule = { code: string; slug: string; shortTitle: string; lessonCount: number; publishedPaths: string[] };

export const navModules = (): NavModule[] =>
  modules.map((m) => ({
    code: m.code,
    slug: m.slug,
    shortTitle: m.shortTitle,
    lessonCount: m.lessonCount,
    publishedPaths: moduleLessons(m).filter((l) => isPublished(l.status)).map((l) => l.path),
  }));

export const navChapters = (m: IndexedModule): NavChapter[] =>
  m.chapters.map((c) => ({
    code: c.code,
    slug: c.slug,
    title: c.title,
    lessons: lessonsOf(c).map((l) => ({
      path: l.path,
      code: l.code,
      title: l.title,
      status: l.status,
      published: isPublished(l.status),
      depth: l.depth,
    })),
  }));

export const EVOLUTION_STAGES = [
  { stage: 0, title: "Foundations", detail: "How computers run programs; your toolchain" },
  { stage: 1, title: "Plain Java", detail: "Bookshelf as an in-memory Java program" },
  { stage: 2, title: "Raw sockets", detail: "A hand-written HTTP server" },
  { stage: 3, title: "Servlets & JDBC", detail: "Bookshelf on Tomcat with a database" },
  { stage: 4, title: "Spring", detail: "IoC, AOP, declarative transactions, MVC" },
  { stage: 5, title: "Spring Boot", detail: "A production-grade REST API" },
  { stage: 6, title: "Microservices", detail: "Services, Kafka, Redis, resilience" },
  { stage: 7, title: "Production", detail: "Containers, observability, system design" },
] as const;
