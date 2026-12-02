import { z } from "zod";

/** Lesson lifecycle — see docs/CONTENT_GUIDELINES.md §10. */
export const LESSON_STATUSES = ["planned", "outlined", "draft", "review", "complete"] as const;
export type LessonStatus = (typeof LESSON_STATUSES)[number];
export const statusRank = (s: LessonStatus) => LESSON_STATUSES.indexOf(s);

/** Onion layers — see docs/CONTENT_GUIDELINES.md §1. */
export const LAYERS = {
  1: { name: "Problem", question: "What problem exists?" },
  2: { name: "Intuition", question: "What is the idea, in plain words?" },
  3: { name: "Developer view", question: "What does the developer write and see?" },
  4: { name: "Internal architecture", question: "What exists inside?" },
  5: { name: "Step-by-step execution", question: "What happens when it runs?" },
  6: { name: "Language & runtime", question: "Which Java mechanisms are involved?" },
  7: { name: "JVM & memory", question: "What happens inside the JVM?" },
  8: { name: "Advanced implementation", question: "How is it really implemented?" },
  9: { name: "Performance & trade-offs", question: "What does it cost? When not to use it?" },
  10: { name: "Real-world engineering", question: "How do professionals use it?" },
} as const;
export type LayerNumber = keyof typeof LAYERS;

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "must be a lowercase slug");
const lessonPath = z.string().regex(/^[a-z0-9-]+\/[a-z0-9-]+\/[a-z0-9-]+$/, "must be module/chapter/lesson");

export const SourceSchema = z.object({
  label: z.string(),
  url: z.url(),
  kind: z.enum(["spec", "jep", "source", "docs", "rfc", "article"]).optional(),
});

export const LessonSchema = z.object({
  code: z.string().regex(/^L\d+$/),
  slug,
  title: z.string().min(2),
  status: z.enum(LESSON_STATUSES),
  depth: z.enum(["deep-dive", "optional"]).optional(),
  estMinutes: z.number().int().positive().optional(),
  outline: z.array(z.string()).optional(),
  objectives: z.array(z.string()).optional(),
  prerequisites: z.array(lessonPath).optional(),
  related: z.array(z.string()).optional(),
  visualizations: z.array(slug).optional(),
  layers: z.array(z.number().int().min(1).max(10)).optional(),
  skipLayers: z.record(z.string(), z.string()).optional(),
  introducesTerms: z.array(slug).optional(),
  sources: z.array(SourceSchema).optional(),
  javaVersion: z.string().optional(),
  versionSensitive: z.boolean().optional(),
  aliases: z.array(z.string()).optional(),
});

export const ChapterSchema = z.object({
  code: z.string().regex(/^C\d+$/),
  slug,
  title: z.string(),
  summary: z.string().optional(),
  lessons: z.array(LessonSchema).min(1),
});

export const ModuleSchema = z.object({
  code: z.string().regex(/^(M\d\d|CAP)$/),
  slug,
  order: z.number().int().min(0),
  title: z.string(),
  shortTitle: z.string(),
  evolutionStage: z.number().int().min(0).max(7),
  why: z.string(),
  requires: z.string().optional(),
  chapters: z.array(ChapterSchema).min(1),
});

export const GlossaryTermSchema = z.object({
  id: slug,
  term: z.string(),
  definition: z.string(),
  introducedIn: lessonPath.optional(),
  aliases: z.array(z.string()).optional(),
});

export type Source = z.infer<typeof SourceSchema>;
export type LessonManifest = z.infer<typeof LessonSchema>;
export type ChapterManifest = z.infer<typeof ChapterSchema>;
export type ModuleManifest = z.infer<typeof ModuleSchema>;
export type GlossaryTerm = z.infer<typeof GlossaryTermSchema>;

/** Shapes of the generated index (src/generated/curriculum.json). */
export interface IndexedLesson extends LessonManifest {
  path: string; // module/chapter/lesson
  moduleSlug: string;
  chapterSlug: string;
  moduleCode: string;
  chapterCode: string;
  order: number; // global linear order
  headings: { id: string; text: string; layer?: number }[];
}
export interface IndexedChapter extends Omit<ChapterManifest, "lessons"> {
  path: string;
  lessons: string[]; // lesson paths
}
export interface IndexedModule extends Omit<ModuleManifest, "chapters"> {
  chapters: IndexedChapter[];
  lessonCount: number;
  statusCounts: Record<LessonStatus, number>;
}
export interface CurriculumIndex {
  generatedAt: string;
  modules: IndexedModule[];
  lessons: Record<string, IndexedLesson>;
  lessonOrder: string[];
  glossary: GlossaryTerm[];
}
export interface SearchRecord {
  id: string;
  kind: "lesson" | "module" | "term";
  title: string;
  text: string;
  href: string;
  context: string;
  status?: LessonStatus;
}
