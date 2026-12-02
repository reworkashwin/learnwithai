import { highlight } from "@/lib/mdx/highlight";
import { readExample } from "@/lib/mdx/examples";
import { CodeFrame, OutputPanel } from "@/components/code/CodeBlock";
import { Quiz, type QuizOption } from "./Quiz";
import { Reveal } from "./Reveal";

/**
 * "Predict the output" — the code is a real example; the revealed output is its
 * verified snapshot. Options are optional: without them the learner predicts, then reveals.
 */
export async function PredictOutput({
  id,
  src,
  options,
  children,
}: {
  id: string;
  src: string;
  options?: QuizOption[];
  children?: React.ReactNode;
}) {
  const { code, snapshot, fileName } = readExample(src);
  const html = await highlight(code, "java");
  return (
    <div className="wide space-y-3">
      <CodeFrame label={`Predict the output · ${fileName}`} code={code} html={html} />
      {options ? (
        <Quiz id={id} options={options} kind="Predict the output">
          {children ?? <p>What does this program print?</p>}
        </Quiz>
      ) : (
        children
      )}
      {snapshot && (
        <Reveal label="Reveal the real output">
          <div className="overflow-hidden rounded-xl border border-border bg-surface">
            <OutputPanel snapshot={snapshot} />
          </div>
        </Reveal>
      )}
    </div>
  );
}
