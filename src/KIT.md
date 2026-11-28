# Kit de diapositivas (contrato para quien escribe sesiones)

Todo lo que necesitas para escribir una diapositiva del curso. Copia los fragmentos tal cual; las clases están probadas en `assets/theme.css`.

## 1. Empezar en 3 pasos

1. Crea `src/slides/sN.html` (N = número de sesión) con una o más `<section class="slide">`. Copia la plantilla de la sección 2.
2. `node build.mjs --samples` regenera `diapos.html` con los ejemplos; `node build.mjs` lo regenera sin ellos.
3. `node tools/check-deck.mjs --only <id>` revisa una diapositiva; sin `--only` revisa todo y deja capturas en la carpeta de screenshots.

Archivos que NO editas: `assets/theme.css`, `assets/deck.js`, `src/head.html`, `src/tail.html`, `src/sprite.svg.html`, `build.mjs`, `tools/`. Si necesitas un componente nuevo, pídelo en el hilo: no añadas CSS en tu archivo.

## 2. Plantilla de diapositiva

```html
<section class="slide" id="s1-por-que" data-session="1" data-block="00" data-title="Por qué un método">
  <h2>Por qué un método</h2>
  <p>Una idea por diapositiva. Máximo 40 palabras en el cuerpo.</p>
  <div class="node node--accent">Concepto clave</div>
  <aside class="notes"><p>Notas para el orador. Fuente: https://…</p></aside>
</section>
```

| Atributo | Obligatorio | Regla |
|---|---|---|
| `id` | sí | único en todo el deck; formato `s{sesión}-{slug}`. Es lo que apuntan los enlaces `data-goto`. |
| `data-session` | sí | `0` intro · `1`–`5` sesiones. Colorea la chip, la barra de progreso y los componentes (`--sess`). |
| `data-title` | sí | título corto. Lo lee el lector de pantalla y sale en la vista general (O). |
| `data-block` | recomendado | número de bloque, p. ej. `09`. La chip muestra "Sesión N" y el número. |
| `<aside class="notes">` | recomendado | notas del orador (tecla N). Nunca se ven en el escenario ni cuentan como palabras. |

Un archivo puede tener varias secciones. Todas deben ser `<section class="slide">`: el build falla si no lo son.

## 3. Lienzo y capas

- Lienzo 1920x1080, escalado a la ventana. Margen seguro: 96 px a los lados y abajo; 176 px arriba (la chip ocupa la franja superior).
- El checker falla si un elemento sale de 64 px desde el borde. Para decoración que deba sangrar fuera, usa `data-bleed` en el elemento.
- Alineación: izquierda por defecto. Centrado solo para portadas y cifras grandes.

| Clase | Efecto |
|---|---|
| `.slide` | base (contenido centrado verticalmente, columna flex) |
| `.slide--top` | contenido arriba (listas largas, agenda) |
| `.two-col` | dos columnas iguales, centradas |
| `.split-visual` | texto 0.9fr + visual 1.1fr |
| `.grid-3` | tres columnas (textos cortos) |
| `.stack-col` | columna con separación de 28 px |
| `.float .float--tl / --tr / --bl / --br` | pieza absoluta (sticker o Rx) en una esquina segura |

## 4. Texto

```html
<h2>Título de sección</h2>                  <!-- 64 px -->
<p class="lead">Subtítulo de 48 px.</p>
<p>Cuerpo de 40 px (mínimo 36).</p>
<p class="caption">Pie o aclaración de 28 px.</p>
<ul><li>Lista corta</li><li>Dos o tres ítems</li></ul>
<p class="muted">Texto secundario (color suave, contraste AA).</p>
```

Títulos de portada: `<h1 class="cover__title">` (128 px). Mínimos en escenario: cuerpo 36, pie 26, código 28.

## 5. Stickers (el único gesto audaz)

Úsalos para una sola idea por diapositiva: una etiqueta, un veredicto, una señal. Varias piezas juntas solo en portada o cierre.

```html
<span class="sticker c-poison sticker--tag rot-steep">Vibecoding</span>
<span class="sticker c-antidote sticker--pill"><svg class="ico" aria-hidden="true" focusable="false"><use href="#i-check"/></svg>Método</span>
<span class="sticker c-sun sticker--seal">ok</span>
<span class="sticker c-blue sticker--big">Grande</span>
<span class="sticker c-mint sticker--small rot-flat">Pequeño</span>
<span class="sticker c-violet" style="--rot: -6deg;">Ángulo a medida</span>
```

| Modificador | Valores |
|---|---|
| forma | (ninguna) redondeada · `sticker--pill` · `sticker--tag` · `sticker--seal` (círculo) |
| color | `c-sun` `c-antidote` `c-poison` `c-blue` `c-mint` `c-tangerine` `c-violet` `c-white` |
| giro | `rot-pos` (+4°) · `rot-flat` (0°) · `rot-steep` (−8°) o `style="--rot: …"` |
| tamaño | (40 px) · `sticker--big` (64) · `sticker--small` (30) |
| tachado | añade `strike` (cruz de cancelación) |
| entrada | añade `slap` solo en portada/cierre (animación única, se desactiva con reducir movimiento) |

Regla de color: el texto del sticker es tinta (`--ink`) salvo en azul y violeta (blanco). Así todos cumplen AA.

## 6. Cápsulas, sellos, avisos y firma

```html
<span class="capsule" style="--c: var(--antidote)">Cápsula con cabo verde</span>
<span class="rx">Rx</span>
<span class="warn"><svg class="ico" aria-hidden="true" focusable="false"><use href="#i-warning"/></svg>Advertencia</span>
<p class="credit">Por <strong>Ulises Millán</strong></p>
<p class="credit credit--closing">Creado por <strong>Ulises Millán</strong> · 2026</p>
```

- `.capsule`: etiqueta blanca con cabo de color (`--c`). Motivo de "cápsula de farmacia". Úsala para subtítulos y tags.
- `.rx`: sello de receta. Solo en momentos de "prescripción" (portada, cierre). Es decorativo: `aria-hidden` o texto corto.
- `.warn`: aviso amarillo para riesgos concretos. No lo uses para decorar.
- `.credit`: firma del autor. En portada: `Por Ulises Millán` bajo el subtítulo. En cierre (sesión 5): `Creado por Ulises Millán · 2026`. No añadas organizaciones, enlaces ni contacto.

## 7. Tarjetas y avisos

```html
<div class="node">Concepto</div>                       <!-- caja con contorno -->
<div class="node node--accent">Concepto de la sesión</div>
<div class="node node--antidote">Método</div>
<div class="node node--poison">Vibecoding</div>

<div class="callout">
  <span class="callout__icon"><svg class="ico" aria-hidden="true" focusable="false"><use href="#i-question"/></svg></span>
  <p>Una sola idea, en 40 px.</p>
</div>
<div class="callout callout--warn">…</div>                <!-- icono sobre sol -->
```

`.callout__icon` usa `--sess`; `callout--warn` lo pone en sol. Un `callout` por diapositiva como máximo.

## 8. Versus (lo que hacer frente a lo que evitar)

```html
<div class="versus">
  <article class="versus__side versus__side--poison">
    <h3 class="versus__title">Vibecoding</h3>
    <ul><li>Pides y aceptas sin leer</li><li>Sin pruebas ni criterio</li></ul>
  </article>
  <div class="versus__vs" aria-hidden="true">vs</div>
  <article class="versus__side versus__side--antidote">
    <h3 class="versus__title">Método</h3>
    <ul><li>Defines el alcance antes</li><li>Revisas cada cambio</li></ul>
  </article>
</div>
```

Dos lados, máximo tres ítems cada uno. `--poison` = lo que evitas; `--antidote` = lo que haces.

## 9. Check-in (práctica de recuperación)

Cada 3–5 diapositivas. La respuesta se revela con `data-step`.

```html
<div class="checkin">
  <p class="checkin__kicker">Pregunta de repaso</p>
  <h2 class="checkin__q">¿Cuál es el primer paso antes de pedir un cambio grande?</h2>
  <ol class="checkin__opts">
    <li class="checkin__opt"><span class="checkin__letter">A</span>Pedir todo de una vez</li>
    <li class="checkin__opt"><span class="checkin__letter">B</span>Acotar el alcance y el criterio de éxito</li>
    <li class="checkin__opt"><span class="checkin__letter">C</span>Cambiar de modelo</li>
  </ol>
  <p class="checkin__answer" data-step>Respuesta: <strong>B</strong>. Sin alcance ni criterio no hay forma de verificar.</p>
</div>
```

Máximo 3 opciones. La pregunta debe testear un concepto, no sintaxis de un harness.

## 10. Código, tablas y capturas

```html
<pre class="code" tabindex="0" aria-label="Ejemplo de configuración JSON"><code>{ "autoCompactWindow": 300000 }</code></pre>

<table class="lite">
  <thead><tr><th>Harness</th><th>Cómo lo haces</th></tr></thead>
  <tbody>
    <tr><td>Claude Code</td><td>Ajusta el valor en settings.json</td></tr>
    <tr><td>Otros harnesses</td><td>Busca la opción equivalente en su documentación</td></tr>
  </tbody>
</table>

<figure class="shot">
  <div class="shot__frame"><img src="assets/Opencode.jpg" alt="Captura de OpenCode con una sesión abierta"></div>
  <figcaption>Captura de OpenCode. Casi todos los harnesses tienen una vista parecida.</figcaption>
</figure>
```

- `.code`: fondo tinta, sin botón de copiar. Máximo 8 líneas en escenario.
- `.lite`: tabla sobria. Las tablas y el código no cuentan como palabras del slide.
- `.shot`: marco 16:10 fijo, la imagen se encaja (`object-fit: contain`). Ancho por defecto 960 px; usa `shot--compact` (720) o `shot--wide` (1280) si el slide lo pide.
- Toda imagen necesita `alt` no vacío. Solo usa imágenes de `assets/` (no las modifiques).

## 11. Diagramas

Todos son HTML/CSS: sin SVG nuevo salvo el anillo del ciclo. Los contornos son tinta en ambos temas.

**Flujo** (pasos en orden):
```html
<div class="flow" role="list" aria-label="Pides, revisas, pruebas, decides">
  <div class="node" role="listitem">Pides</div>
  <span class="flow__arrow" aria-hidden="true"></span>
  <div class="node node--accent" role="listitem">Revisas</div>
  <span class="flow__arrow" aria-hidden="true"></span>
  <div class="node node--antidote" role="listitem">Pruebas</div>
</div>
```

**Capas** (de general a concreto; `--i` = nivel de sangría 0, 1, 2…):
```html
<ol class="stack">
  <li class="stack__layer" style="--i: 0;">Global: tus reglas personales</li>
  <li class="stack__layer" style="--i: 1;">Proyecto: AGENTS.md o CLAUDE.md</li>
  <li class="stack__layer stack__layer--accent" style="--i: 2;">Tarea: lo que pides ahora</li>
</ol>
```

**Ciclo** (4 nodos a 90°; los nodos usan `--a` y `--r`; el anillo son cuatro arcos fijos, copia el de la muestra):
```html
<div class="cycle">
  <svg class="cycle__ring" viewBox="0 0 760 760" aria-hidden="true" focusable="false">
    <path d="M520.9 115.1 A300 300 0 0 1 645 239.3"/>
    <path d="M644.9 520.9 A300 300 0 0 1 520.9 644.9"/>
    <path d="M239.1 644.9 A300 300 0 0 1 115 520.7"/>
    <path d="M115.1 239.1 A300 300 0 0 1 239.1 115.1"/>
  </svg>
  <div class="cycle__node" style="--a: -90deg;">Pruebas</div>
  <div class="cycle__node" style="--a: 0deg;">Reporte</div>
  <div class="cycle__node" style="--a: 90deg;">Arreglo</div>
  <div class="cycle__node cycle__node--accent" style="--a: 180deg;">Verificar</div>
</div>
```
Sitúa `.cycle` (760x760) dentro de `.split-visual`. Con menos de 4 nodos, cambia el ángulo o usa un flujo.

**Línea de tiempo** (hitos horizontales):
```html
<ol class="timeline">
  <li class="timeline__item"><strong>Repaso</strong><span>Lo que ya sabes.</span></li>
  <li class="timeline__item"><strong>Idea</strong><span>Un concepto.</span></li>
  <li class="timeline__item"><strong>Práctica</strong><span>Lo haces tú.</span></li>
</ol>
```

**Medidor de contexto** (valor y techo en %; `--v` = llenado, `--ceil` = marca):
```html
<div class="meter" role="img" aria-label="Contexto al 72 por ciento, techo en 75 por ciento" style="--v: 72%; --ceil: 75%;">
  <div class="meter__track" aria-hidden="true">
    <span class="meter__fill"></span>
    <span class="meter__ceiling"></span>
    <span class="meter__ceiling-label">techo</span>
  </div>
  <div class="meter__scale" aria-hidden="true"><span>0</span><span>límite del modelo</span></div>
</div>
```

**Antes y después**:
```html
<div class="ba">
  <div class="ba__col"><h3>Antes</h3><p>Un prompt largo con todo el historial.</p></div>
  <span class="flow__arrow" aria-hidden="true"></span>
  <div class="ba__col ba__col--after"><h3>Después</h3><p>Un contexto curado y un criterio de éxito.</p></div>
</div>
```

**Nota a mano alzada** (lápiz azul, uso escaso): `<p class="margin-note">¿y si recortas antes?</p>`

## 12. Fragmentos (revelar paso a paso)

Añade `data-step` a cualquier elemento. Se revela en orden de documento: cada pulsación de → (o Espacio) muestra el siguiente; ← oculta el último. Al retroceder a una diapositiva, aparece completa.

```html
<ul>
  <li data-step>Primer punto</li>
  <li data-step>Segundo punto</li>
</ul>
```

Reglas: un fragmento = un paso; no anides fragmentos; la respuesta de un check-in siempre es fragmento.

## 13. Navegación y enlaces

- `data-goto="<id>"` en un `<button>` o `<a>` salta a esa diapositiva. Ejemplo: `data-goto="s2-tokens"`.
- `data-goto="session:N"` salta a la primera diapositiva de la sesión N (lo usa la agenda). Hasta que existan sus diapositivas, el build avisa con WARN, no con error.
- Un enlace externo (documentación) solo en notas del orador, no en el escenario.

## 14. Iconos (`#i-…`)

Uso: `<svg class="ico" aria-hidden="true" focusable="false"><use href="#i-check"/></svg>`. Heredan el color del texto.

| Contenido | Iconos |
|---|---|
| Riesgo y estado | `i-warning` `i-check` `i-cross` `i-question` `i-shield` `i-lock` `i-eye` |
| Ideas | `i-brain` `i-magnifier` `i-flask` `i-gauge` `i-battery` `i-clock` |
| Herramientas | `i-terminal` `i-window` `i-plug` `i-robot` `i-puzzle` `i-rocket` `i-scissors` `i-checklist` |
| Marcas del curso | `i-pill` `i-bug` `i-star` `i-heart` `i-bolt` |
| UI del deck | `i-chev-left` `i-chev-right` `i-grid` `i-notes` `i-moon` |

Para un icono nuevo, pídelo en el hilo: el sprite se dibuja a mano en una rejilla de 48 unidades.

## 15. Notas del orador

`<aside class="notes">…</aside>` dentro de la sección. Tecla N las muestra en un panel; el escenario no las muestra. Incluye aquí: el mensaje que quieres decir, la fuente con URL si la hay y las preguntas de discusión.

## 16. Reglas de contenido

**Hacer**
- Una idea por diapositiva; ≤40 palabras de cuerpo (el check avisa a partir de 60).
- Al menos un visual por diapositiva conceptual (diagrama, sticker, versus, tabla, captura).
- Texto de 36 px o más en el cuerpo; 26 px como mínimo para pies.
- Títulos con sentido, en oración normal ("Dos formas de programar con IA").
- Verbos en activo y acciones concretas en el texto ("Acota el alcance antes de pedir").

**No hacer**
- Párrafos corridos ni listas de más de 4 ítems.
- MAYÚSCULAS para etiquetas, separadores "·" o "A — B" para metadatos, flechas `→` en botones.
- Varios stickers que compiten en la misma diapositiva.
- Tarjetas idénticas en cadena: si repites la misma caja, usa lista, tabla o diagrama.
- Degradados decorativos, sombras suaves, animaciones al entrar cada elemento.

**Voz harness-neutral (obligatoria)**
- Di "tu harness" o "tu agente". Claude Code es un ejemplo entre varios, nunca la voz por defecto.
- Un comando o ajuste específico de un harness va en una tabla "Cómo en tu harness" con su fila, una fila genérica ("otros harnesses: busca la opción equivalente en su documentación") y nunca inventes el nombre de otro harness.
- Preguntas de quiz y de check-in: conceptos, no sintaxis (la sintaxis solo dentro de "ejemplo en Claude Code").

**Microcopy en español**
- Tutea. Tono neutro-profesional con un punto de juego. Sin vulgaridades ("excusas", "trampa del ego").
- Ejemplo de tono: "Pide el cambio, pero dile qué no debe tocar." Mejor que "Recuerda siempre ser específico con tus instrucciones".

## 17. Diseño (decisiones)

**Concepto.** Etiquetas de farmacia y de laboratorio: stickers troquelados, cápsulas, sello Rx, aviso de advertencia, notas a mano alzada. Una sola jugada audaz (stickers + cápsula) y todo lo demás callado.

**Paleta** (todos los textos AA; contraste medido con WCAG 2.1):

| Token | Hex | Uso | Contraste |
|---|---|---|---|
| `--paper` | #F5F6FB | fondo | — |
| `--ink` | #1B1A3A | texto, contornos | 15.5:1 sobre paper |
| `--ink-soft` | #54557A | texto secundario | 6.6:1 sobre paper |
| `--antidote` | #00B67A | método | tinta sobre verde 6.3:1 |
| `--poison` | #FF3D68 | vibecoding | tinta sobre rosa 4.9:1; texto rosa solo ≥36 px (3.2:1) |
| `--sun` | #FFD43B | avisos, versus | tinta 11.7:1 |
| `--blue` | #3B5BFF | sesión 1 | blanco sobre azul 5.1:1 |
| `--tangerine` | #FF8A2B | sesión 4 | tinta 7.1:1 |
| `--mint` | #17C3A2 | sesión 3 | tinta 7.5:1 |
| `--violet` | #7447F0 | sesión 5 | blanco 5.4:1 |

Colores de sesión: `0` intro (tinta), `1` azul, `2` rosa poison, `3` menta, `4` naranja, `5` violeta. Tema oscuro: `D` o automático por el sistema; los contornos se quedan en tinta.

**Tipografía.** Bricolage Grotesque 800 (títulos), Figtree 500/700 (cuerpo), JetBrains Mono (código), Caveat 700 (notas, 48 px). Escala: portada 128, título 104, h2 64, lead 48, cuerpo 40 (mínimo 36), pie 28 (mínimo 26), código 30 (mínimo 28).

**Composición.** Izquierda, 96 px de margen, líneas ≤30 em, 176 px arriba para la chip. Una idea por slide, un visual por concepto.

**Desviaciones respecto al plan de token** (todas deliberadas):
1. `--violet` pasa de #8B5CF6 a #7447F0: #8B5CF6 solo llega a 4.23:1 con blanco y 3.95:1 con tinta (falla AA en ambos).
2. Sesión 2 usa el mismo rosa que "vibecoding": aceptado; en versus el rosa significa "lo que evitas" y en la chip significa "sesión 2".
3. Agenda: los enlaces son `data-goto="session:N"` (resueltos por número de sesión), además de `data-goto` por id. Motivo: en un build solo con intro no existen las diapositivas de sesión.

## 18. Checks

```bash
node build.mjs            # diapos.html con cover + agenda (+ sesiones que existan)
node build.mjs --samples  # añade los ejemplos de src/slides/_sample.html
node tools/check-deck.mjs --samples   # revisa todo, incluidos ejemplos (en memoria, sin escribir diapos.html)
node tools/check-deck.mjs --only s1-por-que           # una diapositiva (id o número)
node tools/check-deck.mjs --file diapos.html          # el archivo real por file://
```

| Check | Nivel | Qué mide |
|---|---|---|
| bbox | FAIL | ningún elemento fuera de la caja o de 64 px de margen (`data-bleed` excluido) |
| images | FAIL | `<img>` cargada y con `alt` no vacío |
| console / requests | FAIL | errores de consola y peticiones fallidas (fuentes de Google = WARN) |
| engine | FAIL | API `window.deck` y navegación (→, go, next/prev, revealAll, tema) |
| responsive | FAIL | sin scroll horizontal a 390 px |
| words | WARN | más de 60 palabras visibles (sin notas, código ni tablas) |
| contrast | WARN | texto < 4.5:1 (< 3:1 si ≥36 px) |
| font-size | WARN | texto < 26 px |
| clipped | WARN | contenido cortado por `overflow: hidden` |

Salida: una línea por diapositiva con palabras, letra más pequeña y contraste mínimo; capturas PNG en el directorio de screenshots (`--out <dir>` para cambiarlo). Código de salida 1 solo con FAIL. Requiere `tools/node_modules` (`cd tools && npm install`) y Chromium de la caché de Playwright o la variable `CHROME_PATH`.

Validación del build (`build.mjs`): error si falta `id`, `data-session` o `data-title`, si hay ids duplicados en todo el documento, si un `data-goto` no existe; aviso si una sesión no tiene `data-block` o si un `session:N` no tiene diapositivas todavía.

## 19. Atajos y API

| Tecla | Acción |
|---|---|
| ← → · PgUp PgDn · Espacio | anterior / siguiente (revela fragmentos antes de avanzar) |
| Inicio · Fin | primera / última |
| O | vista general (tarjetas por título, Esc cierra) |
| N | notas del orador |
| D | tema claro/oscuro (se recuerda en este navegador) |
| F | pantalla completa |
| Clic en el escenario | siguiente (no en texto seleccionado ni en controles) |
| Deslizar (táctil) | siguiente / anterior |

`window.deck`: `go(n)` y `current` son 1-based; `count` es el total; `goTo(target)`; `next()`, `prev()`, `revealAll()`, `setTheme(name?)`. Hash `#/N` sincronizado.

Imprimir o PDF: `diapos.html?print` muestra todas las diapositivas apiladas; la impresión del navegador produce una diapositiva por página 16:9 con todos los fragmentos visibles.
