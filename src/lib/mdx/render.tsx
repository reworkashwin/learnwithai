import { evaluate } from "@mdx-js/mdx";
import * as runtime from "react/jsx-runtime";
import remarkGfm from "remark-gfm";
import rehypeSlug from "rehype-slug";
import type { MDXComponents } from "mdx/types";

import { Layer } from "@/components/lessons/Layer";
import { Analogy, Callout, Danger, History, Mistake, Note, Tip } from "@/components/lessons/Callouts";
import { DeepDive } from "@/components/lessons/DeepDive";
import { Fidelity, Impl, Spec, SpecVsImpl } from "@/components/lessons/Fidelity";
import { MemoryDiagram } from "@/components/lessons/MemoryDiagram";
import { Frame } from "@/components/lessons/StepThrough";
import { StepThrough } from "@/components/lessons/StepThroughServer";
import {
  Exercise,
  Figure,
  Hint,
  InterviewQuestion,
  LessonLink,
  Preview,
  Solution,
  Step,
  Steps,
  Summary,
  TraceThisLine,
} from "@/components/lessons/Practice";
import { Term } from "@/components/lessons/Term";
import { CodeExample, Pre } from "@/components/code/CodeBlock";
import { Bytecode } from "@/components/code/Bytecode";
import { SourceExcerpt } from "@/components/code/SourceExcerpt";
import { BucketDiagram } from "@/components/lessons/BucketDiagram";
import { Sequence } from "@/components/lessons/Sequence";
import { HttpMessage } from "@/components/lessons/HttpMessage";
import { Viz } from "@/components/visualizations/Viz";
import { Recap, Scenario, ThinkFirst, WhatIf } from "@/components/lessons/Teaching";
import { Quiz } from "@/components/quizzes/Quiz";
import { PredictOutput } from "@/components/quizzes/PredictOutput";

/** Everything lesson authors may use. Documented in docs/CONTENT_GUIDELINES.md §1.1. */
export const mdxComponents: MDXComponents = {
  pre: Pre,
  table: (p) => (
    <div className="wide overflow-x-auto">
      <table {...p} />
    </div>
  ),
  Layer,
  Analogy,
  Callout,
  Note,
  Tip,
  Mistake,
  Danger,
  History,
  DeepDive,
  Fidelity,
  Spec,
  Impl,
  SpecVsImpl,
  MemoryDiagram,
  StepThrough,
  Frame,
  Steps,
  Step,
  CodeExample,
  Quiz,
  PredictOutput,
  InterviewQuestion,
  Exercise,
  Hint,
  Solution,
  TraceThisLine,
  Summary,
  Term,
  LessonLink,
  Preview,
  Figure,
  Scenario,
  ThinkFirst,
  WhatIf,
  Recap,
  Bytecode,
  SourceExcerpt,
  BucketDiagram,
  Sequence,
  HttpMessage,
  Viz,
};

export async function renderMdx(source: string) {
  const { default: Content } = await evaluate(source, {
    ...runtime,
    remarkPlugins: [remarkGfm],
    rehypePlugins: [rehypeSlug],
    development: false,
  });
  return <Content components={mdxComponents} />;
}
