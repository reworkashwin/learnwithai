/** Turns program text into the same line markup Shiki produces, so VizShell can highlight lines. */
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function plainCodeHtml(lines: string[]): string {
  return `<pre class="shiki"><code>${lines.map((l, i) => `<span class="line" data-line="${i + 1}" data-ln="${i + 1}">${esc(l) || " "}</span>`).join("\n")}</code></pre>`;
}
