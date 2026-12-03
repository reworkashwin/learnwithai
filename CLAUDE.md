# CLAUDE.md

Interactive Java learning platform ("Beyond Java"): a static Next.js site teaching Java from OOP basics to JVM internals, Spring and distributed systems.

## Read first
All planning lives in `docs/`. Before any work, read the doc for the area you're touching:
- `docs/PROGRESS.md` covers the current phase, open decisions and the coverage report. **Update it at the end of every work session.**
- `docs/IMPLEMENTATION_ROADMAP.md` covers phases and exit criteria. Work only in the current phase.
- `docs/CURRICULUM.md` covers modules → chapters → lessons (IDs like `M03.C4.L3`).
- `docs/ARCHITECTURE.md` covers stack, content model, routing, progress storage and version policy.
- `docs/CONTENT_GUIDELINES.md` covers lesson structure, accuracy rules and the Definition of Done.
- `docs/VISUALIZATION_GUIDELINES.md` covers the simulation engine contract, fidelity labels and the viz catalog.
- `docs/DESIGN_SYSTEM.md` covers tokens, concept color palette and component specs.

## Non-negotiable rules
- Never create placeholder lessons. A `planned` lesson has no MDX file.
- Never mark a lesson/module complete unless it passes the Definition of Done.
- Never show program output that wasn't produced by a real JDK run (`examples:verify`).
- Every internal-mechanism claim gets a primary source and a fidelity label (spec / impl / teaching model), and is version-stamped.
- Never introduce a technology before the lesson explaining the problem it solves.
- Work module by module. **Review gates are delegated (user decision, 2026-11-30):** every chapter is reviewed by the independent `lesson-reviewer` agent (`.claude/agents/lesson-reviewer.md`); fix all blocker/major findings and re-review before marking lessons `complete`, then continue to the next chapter without waiting. Ask the user only for support that genuinely needs them.
- **Onion Learning Method is mandatory** (docs/CONTENT_GUIDELINES.md §1): 10 layers, from problem → developer view → internals → step-by-step execution → language/runtime → JVM/memory → advanced source → trade-offs → real-world. Never a definition followed by code. Never invent a layer's content.
- **Teacher narration standard is mandatory** (docs/CONTENT_GUIDELINES.md §2 and §2a). Voice: a patient Indian classroom teacher. Plain words, then why it exists, then a relatable example, then the formal term, then the mechanism. Conversational Indian English, without caricature and without forcing a local example when a technical one is clearer. Structure: every concept opens with a Bookshelf `<Scenario>`, uses `<ThinkFirst>` before reveals, explains each execution step as what → why → what changed → notice, adds `<WhatIf>` variations and `<Recap>` checkpoints, uses ≥2 examples per core idea, and climbs from absolute beginner to real artifacts (`<Bytecode>` from javap, JDK source, spec text). Accuracy (§4) wins over a friendlier sentence.
