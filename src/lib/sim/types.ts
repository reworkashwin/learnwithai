/**
 * Simulation engine contract (docs/VISUALIZATION_GUIDELINES.md §2).
 * A simulation is a PURE function from input to a list of immutable snapshots.
 */
export type Fidelity = "spec" | "impl" | "model";

export interface TraceStep<S> {
  /** Full snapshot of the simulated state after this step (never mutated later). */
  state: S;
  /** Short title for the timeline (≤ 40 chars). */
  label: string;
  /** What happened and why, in plain words. Also the aria-live text and the transcript. */
  narration: string;
  /** Real source line numbers to highlight in the synced code panel. */
  codeLines?: number[];
  /** Ids of elements to emphasize in the renderer. */
  focus?: string[];
  /** Overrides the simulation's fidelity for this step (e.g. an implementation-only detail). */
  fidelity?: Fidelity;
  /** Extra explanation shown only in the Advanced view. */
  detail?: string;
}

export interface SimulationMeta {
  id: string;
  title: string;
  fidelity: Fidelity;
  /** One sentence: what is simplified, or what it was verified against. */
  fidelityNote: string;
  /** Badge text for "impl" fidelity: which implementation, e.g. "OpenJDK 21", "Spring 7.1". */
  implLabel?: string;
  verifiedAgainst?: string;
}

export class InputError extends Error {}

/** Records snapshots as a simulation runs. */
export class Tracer<S> {
  readonly steps: TraceStep<S>[] = [];
  constructor(private readonly snapshot: () => S, private readonly limit = 600) {}
  emit(label: string, narration: string, extra: Omit<TraceStep<S>, "state" | "label" | "narration"> = {}) {
    if (this.steps.length >= this.limit) throw new InputError(`Too many steps (over ${this.limit}). Use fewer operations.`);
    this.steps.push({ state: this.snapshot(), label, narration, ...extra });
  }
}

export const clone = <T>(v: T): T => structuredClone(v);
