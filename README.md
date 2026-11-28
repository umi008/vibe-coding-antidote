# Vibe Coding Antidote

### Coding with AI Without Vibe Coding

🇬🇧 English · 🇪🇸 [Leer en español](README.es.md)

**A 5-session course on using AI coding agents with a method, not blindly.**
By Ulises Millán · 2026

[![Watch the course trailer](assets/promo-poster.jpg)](https://umi008.github.io/vibe-coding-antidote/antidoto-promo-share.mp4)

▶ [Watch the trailer (44 s, Spanish captions)](https://umi008.github.io/vibe-coding-antidote/antidoto-promo-share.mp4) · 🖥️ [Open the slides](https://umi008.github.io/vibe-coding-antidote/en/slides.html) · 📘 [Read the course](en/course.md)

---

## What is "vibe coding"?

Accepting whatever the AI generates because it *looks like it works*: without reading it, without understanding it, and without a method to verify it.

Using AI is not the problem. Using it **without control** is:

- You don't know what actually happened (did it read the real code, or hallucinate?).
- You can't tell whether the result is correct or only *looks* correct.
- Bugs show up late, when undoing them is expensive.
- The knowledge stays in a chat history, not in your team.

This course is not about *using more AI*. It's about **putting a method around AI**: picking the right harness, understanding what you send and what it costs you, giving the agent the right tools, and automating your quality bar so control doesn't depend on remembering to ask for it.

## Who it's for

Mixed levels: from people who don't use AI to code yet, to people who already work daily with an agent in the terminal or the IDE.

## Syllabus

| Session | Topic | What you take away |
| --- | --- | --- |
| **1** | The Groundwork | Choose your environment and harness, and put the project rules in a file the agent reads on its own. |
| **2** | Context and Tokens | The whole history travels with every message: compact or start fresh in time, and set a context ceiling backed by evidence. |
| **3** | Agent Tools | MCP adds external capabilities, skills add method, and a real workflow combines both. |
| **4** | Quality | The agent does the first QA pass; you review, freeze what's valuable as a test, and measure whether the method works. |
| **5** | Your Workflow | Pick workflows with judgment, and learn from others by copying the principle, not the setup. |

<details>
<summary><b>All 19 blocks</b></summary>

**Session 1 — The Groundwork**
- 00 · Why this course: what "vibe coding" is
- 01 · Work environments
- 02 · Terminals and multiplexers
- 03 · AI harnesses: what they are and their types
- 04 · Agent rules: `CLAUDE.md` / `AGENTS.md`

**Session 2 — Context and Tokens**
- 05 · How a conversation with AI works
- 06 · Tokens: input, output, cache
- 07 · Context: when to compact and when to start a fresh session
- 08 · The context threshold: more isn't always better
- 09 · Your context ceiling

**Session 3 — Agent Tools**
- 10 · MCP vs API + recommended MCPs
- 11 · Skills: what they are and how to choose them
- 12 · Workflow examples: how MCP and skills interact

**Session 4 — Quality**
- 13 · QA with an agent: Playwright MCP
- 14 · Code review of AI-generated code
- 15 · How to know it's working

**Session 5 — Your Workflow**
- 16 · Prepackaged workflows and how to find yours
- 17 · Learn from others, don't clone them
- 18 · Your workflow: exercise, recap and wrap-up

**Appendix** · Catalog of 38 skills

</details>

## Materials

| What | English | Español |
| --- | --- | --- |
| Full course (text) | [`en/course.md`](en/course.md) | [`curso-ia-sin-vibecodear.md`](curso-ia-sin-vibecodear.md) · [PDF](Programar-con-IA-sin-vibecodear.pdf) |
| Slides | [Online](https://umi008.github.io/vibe-coding-antidote/en/slides.html) | [En línea](https://umi008.github.io/vibe-coding-antidote/diapos.html) · [PDF](Diapositivas.pdf) |
| Quiz · Session 1 | [Online](https://umi008.github.io/vibe-coding-antidote/en/quiz-session-1.html) | [En línea](https://umi008.github.io/vibe-coding-antidote/quiz-sesion-1.html) |
| Quiz · Session 2 | [Online](https://umi008.github.io/vibe-coding-antidote/en/quiz-session-2.html) | [En línea](https://umi008.github.io/vibe-coding-antidote/quiz-sesion-2.html) |
| Quiz · Session 3 | [Online](https://umi008.github.io/vibe-coding-antidote/en/quiz-session-3.html) | [En línea](https://umi008.github.io/vibe-coding-antidote/quiz-sesion-3.html) |
| Quiz · Session 4 | [Online](https://umi008.github.io/vibe-coding-antidote/en/quiz-session-4.html) | [En línea](https://umi008.github.io/vibe-coding-antidote/quiz-sesion-4.html) |
| Quiz · Session 5 | [Online](https://umi008.github.io/vibe-coding-antidote/en/quiz-session-5.html) | [En línea](https://umi008.github.io/vibe-coding-antidote/quiz-sesion-5.html) |

Slides and quizzes are self-contained HTML files: download one and open it in your browser, nothing to install. Press **N** in the slides for speaker notes and **O** for the overview.

## Repository layout

```text
.
├── en/                          # English build: course.md, slides.html, quiz-session-N.html
├── curso-ia-sin-vibecodear.md   # Spanish course text (source of truth for content)
├── diapos.html                  # Spanish slides (generated, don't edit by hand)
├── quiz-sesion-{1..5}.html      # Spanish quizzes (generated, don't edit by hand)
├── src/
│   ├── slides/  quizzes/        # Spanish sources
│   ├── en/                      # English sources (same structure)
│   └── KIT.md                   # Slide component kit
├── assets/                      # Theme, deck and quiz engines, images
├── build.mjs                    # Builds slides and quizzes for both languages
└── tools/                       # Layout, accessibility and quiz checks
```

## Build

Only Node.js is needed. The build has no dependencies.

```bash
node build.mjs                    # rebuild slides and quizzes in Spanish and English
node build.mjs --lang en          # one language only (es | en)

# Checks (Playwright)
cd tools && npm install && cd ..
node tools/check-deck.mjs --file en/slides.html   # must end with 0 WARN / 0 FAIL
node tools/check-quiz.mjs --file en/quiz-session-1.html
```

---

Made by **Ulises Millán**.
