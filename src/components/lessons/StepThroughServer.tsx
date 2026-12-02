import { highlight } from "@/lib/mdx/highlight";
import { readExample } from "@/lib/mdx/examples";
import { StepThroughClient } from "./StepThrough";

/**
 * Authored step-by-step execution (Layer 5). With `src`, the example's code is shown
 * alongside and each <Frame lines="…"> highlights the lines it describes.
 */
export async function StepThrough({ title, src, children }: { title: string; src?: string; children: React.ReactNode }) {
  let codeHtml: string | undefined;
  let fileName: string | undefined;
  if (src) {
    const ex = readExample(src);
    codeHtml = await highlight(ex.code, "java");
    fileName = ex.fileName;
  }
  return (
    <StepThroughClient title={title} codeHtml={codeHtml} fileName={fileName}>
      {children}
    </StepThroughClient>
  );
}
