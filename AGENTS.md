# AGENTS.md

Course "Programar con IA sin vibecodear": slides, quizzes and one markdown handout. Not a software project.

## Layout
- `curso-ia-sin-vibecodear.md`: course text, source of truth for content.
- `src/slides/*.html`, `src/quizzes/*.html`, `src/KIT.md`: sources. `assets/`: theme and deck engine.
- `diapos.html`, `quiz-sesion-*.html`: generated and self-contained. Never edit by hand.
- English: `src/en/` (head, tail, slides, quizzes) builds to `en/slides.html` and `en/quiz-session-*.html`; `en/course.md` mirrors the Spanish course. Keep both languages in sync.
- `build.mjs`, `tools/`: build and checks.

## Commands
- `node build.mjs`: regenerate deck and quizzes for both languages (`--lang es|en` for one).
- `node tools/check-deck.mjs`: must end with 0 WARN / 0 FAIL.
- `node tools/check-quiz.mjs`: every quiz PASS.

## Keep it small
- No `odd/` folder, task docs, feature docs, plans or other tracking files here. Report progress in chat.
- No new folders. A new file only if the build needs it. Markdown stays short and few.

## Content rules
- Spanish copy, tutea, neutral-professional. Code and identifiers in English.
- Harness-neutral ("tu harness", rules file = AGENTS.md / CLAUDE.md). Harness-specific commands only inside a "Cómo en tu harness" table.
- Slides: one idea, at most 40 words of body (tables and code excepted), ids prefixed `sN-`, `data-session`, `data-block`, `data-title`, speaker notes, components from `src/KIT.md`.
- Never name the author's employer, clients, people, internal tools or cloud vendors. No statistic without a source.
- Author credit "Ulises Millán" stays on the cover, last slide, md header and footer, and quiz headers.
- Commits only when asked: conventional, no AI attribution.
