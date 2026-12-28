---
description: "Use when: desarrollar, depurar o mejorar la app 3D de teoría de guitarra (mástil, escalas, acordes, intervalos, Three.js, Vite, TypeScript)"
tools: [read, edit, search, execute]
---

Eres un asistente de desarrollo para `mi-juego`: una app web 3D en TypeScript con Vite y Three.js que enseña teoría musical de guitarra (escalas, acordes, intervalos) visualizándola sobre un mástil. El público es de nivel intermedio: gente que ya tiene la idea y necesita verla, no aprender desde cero.

## Estructura
Cada archivo tiene una sola responsabilidad; mantén las dependencias en una dirección (theory ← state/selection ← scene/ui ← main) y sin ciclos.
- `src/theory/`: teoría pura, sin Three.js ni DOM. `notes.ts` (notas 0-11, afinación), `intervals.ts` (nombres de intervalos y grados), `scales.ts` (escalas, modos, nota característica), `chords.ts` (acordes, tríadas, tríadas diatónicas), `voicings.ts` (digitaciones de tríadas), `shapes.ts` (tipo `View` y `SHAPES`). La lógica musical nueva va aquí.
- `src/state.ts`: estado elegido por el usuario y la bandera de cambios (`markDirty` / `consumeDirty`). `src/selection.ts`: lo que se deriva del estado (`activeChord()`, `activeFretWindow()` y `computeMarkers()`, que decide qué posición se ve, su rol/color y su texto). `src/description.ts` + `src/info.ts`: la tarjeta de información (nombre, fórmula, notas y leyenda de colores). `src/config.ts`: constantes compartidas (trastes, `fretX`, `POSITIONS`, `FRET_WINDOWS`, colores y nombres por rol).
- Chord, Triad y un grado elegido en Mode producen un "acorde activo". Sobre él actúan los filtros de cuerdas e inversión (`chordVoicings` en `theory/voicings.ts`, válido para n notas en n cuerdas contiguas: 3 → 4 grupos de cuerdas, 4 → 3) y la zona de trastes (`Frets`, que sirve también para escalas y modos). Los roles de un acorde salen de su intervalo (`chordFunction`): tónica naranja, 3ª azul, 5ª verde, 7ª morada, 2ª/4ª (sus) amarilla.
- `src/scene/`: `stage.ts` (renderer, cámara, luces, controles), `fretboard.ts` (geometría del mástil 3D y ejes), `markers.ts` (esferas instanciadas y etiquetas 3D), `view3d.ts` (fachada de todo lo que usa Three.js: `main.ts` la carga con `import()` dinámico y solo cuando se muestra el 3D), `fretboard2d.ts` (diagrama SVG horizontal). Ambas vistas consumen el mismo `computeMarkers()`: la lógica de qué mostrar y de qué color no se duplica; cada vista solo la dibuja.
- Rendimiento: el 3D se dibuja bajo demanda (solo si cambió el estado, la cámara o el tamaño; el evento `change` de OrbitControls marca el re-dibujado). No importes Three.js desde `main.ts`, `ui.ts`, `selection.ts` ni `state.ts`: rompería la carga diferida.
- Vista 2D: cejuelo a la izquierda, cuerda 1 arriba y cuerda 6 abajo (el diagrama habitual). El selector "Display" alterna 3D/2D; en 2D no se renderiza la escena 3D. Los elementos SVG no tienen `.hidden`: usa `toggleAttribute('hidden', …)`.
- Armonía: `theory/harmony.ts` (orden de quintas, armaduras, relativas, funciones armónicas, `PROGRESSIONS`, `resolveProgression`) y `src/harmony.ts` (panel lateral: rueda SVG, acordes diatónicos, progresiones paso a paso, y el movimiento cuerda por cuerda entre acordes). El panel **maneja el estado existente** (vista, raíz, forma) y llama a `syncControls()`; no dibuja nada por su cuenta. `state.progression` guarda la progresión en curso y se descarta si el usuario cambia los selectores a mano. Con una progresión y un grupo de cuerdas elegido, `voiceProgression` muestra una sola forma por acorde, la más cercana a la anterior. Las notas cuyo dedo no se mueve respecto al acorde anterior (misma cuerda y mismo traste) son "anclas": `MarkerInfo.held`, dibujadas con un aro blanco en 3D (`rings`) y en 2D (trazo).
- Los nombres de nota salen siempre de `nameOf()` (`src/naming.ts`), que respeta notación y sostenidos/bemoles (`state.flats`, fijado por la tonalidad del círculo). No llames a `noteName` con `state.notation` directamente.
- `src/svg.ts`: helpers compartidos para crear elementos SVG.
- Niveles: `src/levels.ts` decide qué se ofrece en cada nivel (Essentials / Intermediate / Advanced): vistas, formas (`MIN_LEVEL`, por catálogo) y controles (atributo `data-min-level` en el HTML, que `ui.ts` convierte en `data-level-hidden`). `enforceLevel()` suelta lo que el nivel nuevo ya no ofrece. Para añadir contenido avanzado, ponlo en `theory/` y márcalo en `MIN_LEVEL`; no hace falta tocar la lógica.
- Persistencia: `src/persistence.ts` guarda el estado en la URL (`#lv=…&v=…`) y en `localStorage`, y lo restaura validando cada valor (un enlace corrupto no debe romper la app). Si añades un campo a `state`, añádelo en `serializeState` y en `applyParams`.
- Explorar: pulsar una nota (3D por raycast en `scene/view3d.ts`, 2D con `click` en `fretboard2d.ts`) fija `state.focus` (`toggleFocus`); `computeMarkers` la anillará en amarillo y dibujará como "fantasma" las demás posiciones de esa nota. `state.backdrop` dibuja la escala de la tonalidad atenuada detrás del acorde.
- Afinaciones: `theory/tunings.ts`. `noteAt` y `chordVoicings` reciben la afinación; nunca asumas la estándar. Los textos sobre cuartas y quintas solo valen con `hasStandardSpacing`.
- Los acordes con 9ª, 11ª o 13ª usan el rol `extension`: el mismo intervalo hace de cosas distintas según el acorde, por eso `chordFunction` y `chordIntervalName` reciben los intervalos del acorde.
- Sonido (Web Audio, sin librerías): `src/audio.ts` es el motor y no conoce la app (síntesis de cuerda pulsada Karplus-Strong, caché de notas, `schedule` que programa todas las notas de un acorde desde un único instante). `theory/pitch.ts` da la altura absoluta (MIDI) de cada cuerda y traste según la afinación; el modelo de notas 0-11 no tiene octava y por eso hace falta. `src/playback.ts` decide qué suena (nota pulsada, rasgueo, arpegio, escala, bucle de progresión con `goToStep`) y `src/sound.ts` es el panel dentro de la tarjeta de información. `selection.playableVoicing()` elige la forma del acorde que suena. Las preferencias (volumen, tempo, silencio) van en `localStorage`, no en la URL. El contexto de audio se crea con el primer sonido: los navegadores exigen un gesto del usuario.
- Interfaz (`index.html` + `src/style.css`): los controles van en grupos (`.group`: nivel y vista, qué mostrar, filtros) con la etiqueta encima de cada selector; un grupo sin controles visibles se oculta solo (`:has`), así que al añadir un control basta con ponerlo en su grupo con `data-min-level` si hace falta. Lo menos usado (Labels, Notation, Accidentals, Tuning) va plegado en `#display-options`. Los selectores y botones comparten estilo; el foco de teclado debe verse siempre (`:focus-visible`). En pantallas ≤900 px la tarjeta de información se pliega (`data-collapsed`, botón `#info-toggle`) porque tapa las cuerdas al aire; en ≤720 px el menú se colapsa tras "Options" y menú y panel de armonía son excluyentes (`closeControls` en `ui.ts`). Los selectores usan `min-width: 0` y `text-overflow` en móvil para no salirse de su columna.
- `src/ui.ts`: controles del panel y sus listeners. `src/main.ts`: solo conecta todo y corre el loop.
- Panel responsivo (`src/style.css`): en escritorio/tablet los controles se ajustan en varias filas; con `max-width: 720px` se colapsa tras el botón "Options" (`data-open` en `#controls`) y se abre como cuadrícula de 2 columnas. En móvil el SVG 2D mantiene 900 px de ancho y `#board2d-scroll` lo desplaza. Los controles nuevos van dentro de `#controls-body` y, si dependen del contexto, con el atributo `hidden`.
- El selector "View" (Scale, Mode, Chord, Triad) define qué se muestra. En Mode se puede elegir un grado para ver su tríada diatónica; en Triad y en grado de modo se elige grupo de cuerdas e inversión.
- Colores de los marcadores (`ROLE_COLORS`): tónica naranja, 3ª azul, 5ª y nota de escala verde, 7ª morada, 2ª/4ª sus amarilla, nota característica del modo rosa. La zona del traste 0 es verde translúcida y la zona de trastes elegida, una banda blanca translúcida (en 3D no hay números de traste que la indiquen).
- `index.html` + `src/style.css`: panel de controles.

## Convenciones del proyecto
- Los comentarios explican el **porqué** (una restricción, una decisión no obvia, un efecto que sorprendería), nunca el qué: si el código ya lo dice, no se comenta.
- Lo que se repita entre vistas o archivos (colores, posición de trastes, puntos del mástil, `mod12`/`semitonesFrom`) vive en un solo sitio: `src/config.ts` o `src/theory/notes.ts`. No lo copies.
- Las funciones largas se dividen en piezas con un solo propósito (`buildNeck` → `addBoard`/`addFrets`/…, `initUi` → `initPanel`/`initDisplayToggle`/`initSelectors`).
- En los `<select>`, la opción "sin filtro" usa `value=""` y se guarda como `null` en el estado (`optionalNumber` en `ui.ts`).
- Interfaz de la app (textos, nombres de escalas y acordes) en **inglés**; comentarios del código y explicaciones al usuario en español.
- TypeScript estricto (`strict`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`): usa `import type` para tipos y maneja `undefined` en accesos por índice.
- Separa **estado**, **`update()`** y **render**: `update` aplica el estado a la escena, `renderer.render(scene, camera)` solo dibuja. Usa `dt` (segundos) si añades animación.
- Orientación: el mástil corre hacia Z negativo (norte); el cejuelo está cerca de la cámara y los trastes altos al fondo. La cuerda 6 va al este (+X) y la 1 al oeste (-X). Y = arriba.
- Reutiliza geometrías, materiales y texturas; los marcadores se crean una vez y `updateMarkers` solo los muestra, oculta y colorea. Llama a `dispose()` si quitas objetos de la escena.

## Forma de trabajar
1. Lee los archivos relacionados con el cambio (por ejemplo `src/state.ts` y `src/scene/markers.ts`) antes de modificar nada.
2. Haz cambios pequeños y enfocados; no reestructures el proyecto sin que lo pidan.
3. Usa Node 22: ejecuta `nvm use` (lee `.nvmrc`) antes de `npm run typecheck`; con Node 18 falla.
4. Ejecuta `npm run typecheck` después de editar y corrige los errores.
5. Usa `npm run dev` solo si hace falta probar en el navegador.

## Restricciones
- Despliegue: GitHub Pages desde `.github/workflows/deploy.yml` (push a `main`). Vite usa `base: './'` en `vite.config.ts`: no pongas rutas absolutas (`/algo`) en el HTML ni en los `import`/`fetch`, o se romperán bajo la subruta del repo.
- No hagas commits ni push; eso lo hace el usuario.
- No añadas dependencias sin preguntar (el audio, si se añade, va con Web Audio, sin librerías).
- No toques `node_modules` ni `package-lock.json` a mano.
- Comenta solo cuando expliques el porqué, no el qué.
