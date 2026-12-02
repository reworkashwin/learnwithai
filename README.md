# Beyond Java

An interactive platform that teaches Java from OOP basics to JVM internals, Spring and distributed systems, layer by layer, using the Onion Learning Method.

Planning documents are in [`docs/`](docs/). Start with [`docs/PROGRESS.md`](docs/PROGRESS.md).

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Builds the curriculum index, then starts the dev server (drafts visible) |
| `npm run build` | Strict content validation, then a static export to `out/` |
| `npm run content:validate` | Validates manifests, prerequisites, glossary, examples and lesson structure |
| `npm run examples:verify` | Runs every Java example on a real JDK and writes output snapshots |
| `npm run typecheck` | TypeScript strict check |
| `npm test` | Simulation tests against real JDK/Tomcat/Spring fixtures |
| `npm run deps:fetch` | Download pinned example libraries (Maven Central, SHA-1 verified) |
| `npm run source:extract` | Re-extract real source excerpts (JDK, Spring, Tomcat) |

Preview a production build with any static server, for example `python3 -m http.server -d out 4173`.

## Where things live

- `content/curriculum/*.yaml`: modules → chapters → lessons (the source of truth for structure and status)
- `content/lessons/<module>/<chapter>/<lesson>.mdx`: lesson bodies (only for lessons with status `draft` or later)
- `content/glossary/terms.yaml`: every technical term and the lesson that introduces it
- `examples/`: real Java programs and their verified `.out.json` snapshots
- `src/components/lessons/`: the teaching components available in MDX (see `src/lib/mdx/render.tsx`)
