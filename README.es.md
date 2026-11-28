# Programar con IA sin vibecodear

🇬🇧 [Read in English](README.md) · 🇪🇸 Español

**Un curso de 5 sesiones para usar agentes de IA con método, no a ciegas.**
Por Ulises Millán · 2026

[![Ver el video del curso](assets/promo-poster.jpg)](https://umi008.github.io/vibe-coding-antidote/antidoto-promo-share.mp4)

▶ [Ver el video (44 s)](https://umi008.github.io/vibe-coding-antidote/antidoto-promo-share.mp4) · 🖥️ [Abrir las diapositivas](https://umi008.github.io/vibe-coding-antidote/diapos.html) · 📄 [Curso en PDF](Programar-con-IA-sin-vibecodear.pdf) · 📑 [Diapositivas en PDF](Diapositivas.pdf)

---

## ¿Qué es "vibecodear"?

Aceptar lo que la IA genera porque *funciona a simple vista*: sin leerlo, sin entenderlo y sin un método para verificarlo.

El problema no es usar IA. Es usarla **sin control**:

- No sabes qué pasó realmente (¿leyó el código real o alucinó?).
- No sabes si lo que quedó es correcto o solo *parece* correcto.
- Los bugs aparecen tarde, cuando deshacer ya es caro.
- El conocimiento se queda en el historial del chat, no en el equipo.

Este curso no trata de *usar más IA*. Trata de **poner método alrededor de la IA**: elegir bien tu harness, entender qué le mandas y cuánto te cuesta, darle las herramientas correctas y automatizar el criterio de calidad para que el control no dependa de tu memoria.

## Para quién es

Público de nivel mixto: desde quien todavía no usa IA para programar hasta quien ya trabaja a diario con un agente en la terminal o en el IDE.

## Temario

| Sesión | Tema | Lo que te llevas |
| --- | --- | --- |
| **1** | El terreno | Elegir entorno y harness, y dejar las reglas del proyecto en un archivo que el agente lee solo. |
| **2** | Contexto y tokens | El historial viaja completo en cada mensaje: compacta o empieza de cero a tiempo, y fija un techo de contexto con evidencia. |
| **3** | Herramientas del agente | MCP da capacidades externas, las skills dan método, y un flujo real combina ambos. |
| **4** | Calidad | El agente hace la primera pasada de QA; tú revisas, congelas lo valioso como test y mides si el método funciona. |
| **5** | Tu flujo | Elige workflows con criterio y aprende de otros copiando el principio, no el setup. |

<details>
<summary><b>Los 19 bloques</b></summary>

**Sesión 1 — El terreno**
- 00 · Por qué este curso: qué es "vibecodear"
- 01 · Entornos de trabajo
- 02 · Terminales y multiplexor
- 03 · AI harnesses: qué son y tipos
- 04 · Reglas de agente: `CLAUDE.md` / `AGENTS.md`

**Sesión 2 — Contexto y tokens**
- 05 · Cómo funciona una conversación con IA
- 06 · Tokens: input, output, cache
- 07 · Contexto: cuándo compactar y cuándo empezar sesión nueva
- 08 · El umbral del contexto: más no siempre es mejor
- 09 · Tu techo de contexto

**Sesión 3 — Herramientas del agente**
- 10 · MCP vs API + MCPs recomendados
- 11 · Skills: qué son y cómo elegirlas
- 12 · Ejemplos de flujos: cómo interactúan MCP y skills

**Sesión 4 — Calidad**
- 13 · QA con agente: Playwright MCP
- 14 · Code review de código generado por IA
- 15 · Cómo saber si está funcionando

**Sesión 5 — Tu flujo**
- 16 · Workflows preempaquetados y cómo encontrar el tuyo
- 17 · Aprende de otros, no los clones
- 18 · Tu flujo: ejercicio, recap y cierre

**Anexo** · Catálogo de 38 skills

</details>

## Material

| Qué | Archivo | Abrir |
| --- | --- | --- |
| Curso completo (texto) | [`curso-ia-sin-vibecodear.md`](curso-ia-sin-vibecodear.md) | [PDF](Programar-con-IA-sin-vibecodear.pdf) |
| Diapositivas | [`diapos.html`](diapos.html) | [En línea](https://umi008.github.io/vibe-coding-antidote/diapos.html) · [PDF](Diapositivas.pdf) |
| Quiz sesión 1 | [`quiz-sesion-1.html`](quiz-sesion-1.html) | [En línea](https://umi008.github.io/vibe-coding-antidote/quiz-sesion-1.html) |
| Quiz sesión 2 | [`quiz-sesion-2.html`](quiz-sesion-2.html) | [En línea](https://umi008.github.io/vibe-coding-antidote/quiz-sesion-2.html) |
| Quiz sesión 3 | [`quiz-sesion-3.html`](quiz-sesion-3.html) | [En línea](https://umi008.github.io/vibe-coding-antidote/quiz-sesion-3.html) |
| Quiz sesión 4 | [`quiz-sesion-4.html`](quiz-sesion-4.html) | [En línea](https://umi008.github.io/vibe-coding-antidote/quiz-sesion-4.html) |
| Quiz sesión 5 | [`quiz-sesion-5.html`](quiz-sesion-5.html) | [En línea](https://umi008.github.io/vibe-coding-antidote/quiz-sesion-5.html) |

Las diapositivas y los quizzes son HTML autocontenidos: descárgalos y ábrelos en el navegador, sin instalar nada.

¿En inglés? Todo el material está traducido en [`en/`](en/): [curso](en/course.md), [diapositivas](https://umi008.github.io/vibe-coding-antidote/en/slides.html) y [quizzes](https://umi008.github.io/vibe-coding-antidote/en/quiz-session-1.html).

## Estructura del repo

```text
.
├── curso-ia-sin-vibecodear.md   # Texto del curso (fuente de verdad del contenido)
├── diapos.html                  # Diapositivas generadas (no editar a mano)
├── quiz-sesion-{1..5}.html      # Quizzes generados (no editar a mano)
├── en/                          # Versión en inglés generada (course.md, slides.html, quiz-session-N.html)
├── src/
│   ├── slides/                  # Fuente de cada sesión
│   ├── quizzes/                 # Fuente de cada quiz
│   ├── en/                      # Fuentes en inglés (misma estructura)
│   └── KIT.md                   # Componentes disponibles para las diapositivas
├── assets/                      # Tema, motor del deck e imágenes
├── build.mjs                    # Genera diapos.html y los quizzes
└── tools/                       # Checks de layout, accesibilidad y quizzes
```

## Compilar

Solo necesitas Node.js. El build no tiene dependencias.

```bash
node build.mjs                    # regenera diapos y quizzes en español e inglés
node build.mjs --lang en          # solo un idioma (es | en)

# Checks (usan Playwright)
cd tools && npm install && cd ..
node tools/check-deck.mjs         # debe terminar con 0 WARN / 0 FAIL
node tools/check-quiz.mjs         # todos los quizzes en PASS
```

---

Hecho por **Ulises Millán**.
