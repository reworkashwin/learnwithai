# Design System

Direction: **"engineering notebook meets premium IDE."** Calm neutral surfaces, excellent typography, and color reserved for meaning. The visuals should feel like a well-designed technical book with live instruments embedded in it, not a marketing site.

## 1. Principles

1. **Color carries meaning, never decoration.** Every hue maps to a concept (heap, stack, thread, request…) and keeps that meaning across all 17 modules.
2. **Prose first.** Reading comfort beats density: ~72ch measure, generous line-height, clear heading rhythm.
3. **Motion explains state change.** Animate *transitions between states* (an entry dropping into a bucket), not page chrome.
4. **One visual vocabulary.** An object, a reference, a thread or a request looks the same in every visualization.
5. **Dark mode is first-class.** It is designed alongside light mode, not inverted from it.
6. **Avoid:** heavy gradients, glassmorphism, cards-around-every-paragraph, giant hero whitespace, emoji-as-iconography, gratuitous parallax.

## 2. Typography

| Role | Font | Size / line-height | Notes |
|---|---|---|---|
| UI & body | **Inter** (variable) | 17px / 1.7 for lesson prose; 14–15px UI | `font-feature-settings: "cv11", "ss01"` |
| Headings | Inter, tighter tracking | H1 36/1.2 · H2 26/1.3 · H3 20/1.4 | H2 = lesson sections (TOC entries) |
| Code | **JetBrains Mono** | 14px / 1.6 | Ligatures off by default (beginners must see real characters) |
| Visualization labels | Inter 12–13px, tabular numbers | — | `font-variant-numeric: tabular-nums` for indices/addresses |

Fonts are self-hosted via `next/font` (no layout shift, no third-party requests).

## 3. Color tokens

Defined as CSS variables in `src/styles/tokens.css`, consumed by Tailwind v4 `@theme`. Values are OKLCH. Every pair is checked for WCAG AA contrast in both themes.

### 3.1 Neutrals & surfaces
| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | near-white warm gray | `oklch(0.17 0.01 260)` | Page |
| `--surface` | white | `oklch(0.21 0.01 260)` | Panels, code blocks, viz frames |
| `--surface-2` | gray-50 | `oklch(0.25 0.01 260)` | Nested panels, hover |
| `--border` | gray-200 | gray-800 equiv. | Hairlines (1px) |
| `--text` / `--text-muted` / `--text-subtle` | 3-step scale | 3-step scale | Hierarchy |
| `--accent` | **Indigo** | lighter indigo | Links, focus rings, primary actions, progress |

### 3.2 Semantic callout colors
| Token | Hue | Component |
|---|---|---|
| `--note` | blue | Note |
| `--tip` | green | Tip / Best practice |
| `--warn` | amber | Common mistake / Warning |
| `--danger` | red | Danger / Security |
| `--deep` | violet | Deep dive / Internals |
| `--history` | sepia/brown | "Life before X" / History |
| `--analogy` | teal | Analogy |

### 3.3 Concept palette (shared by all visualizations)

These are **reserved meanings**. A visualization may not reuse a concept hue for something else.

| Concept | Token | Hue | Also encoded by (non-color) |
|---|---|---|---|
| Stack / stack frame | `--c-stack` | blue | Stacked rectangles with frame headers |
| Heap / object | `--c-heap` | amber | Rounded "object" cards with class tag |
| Metaspace / class metadata | `--c-meta` | violet | Dashed border |
| Reference (pointer) | `--c-ref` | slate | Arrow with dot origin |
| Thread | `--c-thread` | teal | Swim lane with thread name chip |
| Lock / monitor | `--c-lock` | rose | Lock glyph |
| Request / message / packet | `--c-msg` | cyan | Envelope/packet glyph moving along edges |
| Database / persistence | `--c-db` | emerald | Cylinder glyph |
| Spring container / bean | `--c-bean` | green (Spring-adjacent) | Bean pill shape |
| Proxy | `--c-proxy` | violet-gray | Wrapper outline around a bean |
| Garbage / unreachable | `--c-garbage` | gray @ 40% + strikethrough | Faded, hatched |
| Active / current step | `--c-focus` | accent indigo glow | Thicker outline + label "▶ now" |
| Error / failure | `--c-error` | red | ✕ marker |

State colors for lifecycles (thread states, entity states, circuit breaker): drawn from a separate **ordinal** ramp, so states are never confused with concept colors.

## 4. Spacing, radius, elevation

- Spacing scale: 4px base (`1 = 4px`). Prose blocks are separated by `6` (24px); sections by `12` (48px).
- Radius: `sm 4px` (chips), `md 8px` (code, callouts), `lg 12px` (viz frames). No pill-shaped containers except tags.
- Elevation: borders over shadows. One subtle shadow level only for floating elements (popovers, command palette).

## 5. Core layout

- **App shell:** sticky header (56px), left nav 280px, right rail 240px, content measure 72ch.
- **Wide blocks** (visualizations, code comparisons, diagrams) break out to ~1100px, centered, still inside the shell.
- **Full-bleed mode** for a visualization: "Expand" button opens it in a focus overlay (Esc closes).
- **Breakpoints:** `sm 640`, `md 768`, `lg 1024` (left nav drawer below), `xl 1280` (right rail visible at and above).
- **Mobile:** single column. Visualizations switch to stacked panels (canvas above, controls + narration below) and remain fully operable by touch.

## 6. Components (visual spec)

### Lesson chrome
- **Lesson header:** breadcrumb → H1 → meta row (⏱ minutes · depth badge · `Java 25` badge · status) → Objectives list (checkbox style, not interactive) → Prerequisites chips (linked; ✓ if completed).
- **Section headings:** H2 with a small, muted section-type eyebrow above it (e.g. `WHY THIS EXISTS`, `INTERNAL WORKING`). Learners always know where they are in the 21-part structure.
- **Prev/Next:** two large cards at the bottom showing the lesson title and its module.

### Teaching blocks
- **Callout:** left 3px colored rule + icon + title. Background tinted at 6–8% only.
- **AnalogyBlock:** teal callout. It always ends with a "Where the analogy breaks" line.
- **SpecVsImpl:** two-column block ("Guaranteed by the spec" | "HotSpot does this") with source links.
- **FidelityBadge:** `SPEC` (solid indigo); implementation (outlined violet) labeled with the actual implementation, such as `OPENJDK 21`, `HOTSPOT`, `SPRING 7.1` or `TOMCAT 11`; `TEACHING MODEL` (dashed gray). Shown on every visualization and next to implementation-specific claims.
- **History / Life before X:** sepia callout with a small timeline.
- **Term:** dotted underline. Hover/focus shows the glossary definition popover with a link to the lesson that introduced it.

### Code
- **CodeExample:** filename tab, language, copy button, optional "Output" tab showing **verified output** marked `✓ Verified on JDK 25.0.x`.
- **CodeWalkthrough:** code on the left, explanation steps on the right. Clicking a step highlights its lines; on mobile the layout stacks.
- **CodeComparison:** side-by-side "Before / After" or "Wrong / Right" with diff highlights.
- **SourceTour:** excerpt from OpenJDK/Spring source with a permalink to the exact tag/commit, line-anchored annotations, and a "simplified" badge if code was trimmed.

### Assessment
- **Quiz:** one question at a time, immediate feedback with an explanation for *every* option (including why wrong answers are wrong).
- **PredictOutput:** code + free-text or choice input → reveal verified output → explanation.
- **SpotTheBug:** click the buggy line(s).
- **InterviewQuestion:** collapsible "model answer", with a "what interviewers look for" list.

### Visualization frame (shared by all `◆` visualizations)
```
┌ Title ─────────────────────────────── [Simple|Advanced] [FIDELITY] [⤢] ┐
│ Input panel (editable code/values, presets ▾)                          │
│ ┌──────────────── Canvas ────────────────┐ ┌── Synced code ──────────┐ │
│ │                                         │ │ highlighted lines       │ │
│ └─────────────────────────────────────────┘ └─────────────────────────┘ │
│ Narration: "Step 4/11 — index = (16-1) & hash = 5 → bucket 5 is empty" │
│ ⏮  ◀  ▶/⏸  ▶|  ⟲   speed ▾   ━━━━━●━━━━━━━ timeline (labeled steps)   │
└────────────────────────────────────────────────────────────────────────┘
```

## 7. Motion

- Library: `motion/react`. Durations: 150ms (UI), 250–400ms (state transitions in viz). Easing: standard ease-out. Path animations (packets moving) are linear.
- Animate only what changed between trace steps. Unchanged elements stay still.
- `prefers-reduced-motion: reduce` → no translate/scale. State changes become crossfades ≤100ms. Stepping still works exactly the same.

## 8. Iconography

- **Lucide** icon set (consistent 1.5px stroke). Custom glyphs for concept vocabulary (object card, bean pill, packet, cylinder, lock) are drawn as SVG components with the same stroke weight.

## 9. Theming

- `next-themes`, `class` strategy, system default, no flash (script in `<head>`).
- Code highlighting: Shiki dual themes (`github-light` / `github-dark-dimmed` or custom), switched via CSS variables with no re-render.
- Mermaid and React Flow read the same CSS tokens. Mermaid re-renders on theme change.

## 10. Accessibility checklist (per component)

- Focus visible (2px accent ring, offset 2px). Every interactive element is reachable by keyboard.
- Visualizations: `Space` play/pause, `→/←` step, `Home` reset; `aria-live="polite"` narration; "Show transcript" toggles a full text list of steps.
- Contrast: text ≥ 4.5:1, large text/graphics ≥ 3:1, in both themes.
- No information by color alone (see concept table "also encoded by").
