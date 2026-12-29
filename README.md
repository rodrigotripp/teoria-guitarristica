# 3D Guitar Theory

Una aplicación interactiva para ver y oír la teoría musical sobre el mástil de la guitarra. Está pensada para quien ya tiene la idea y necesita verla: escalas, modos, acordes, intervalos y armonía sobre un mástil en 3D o en un diagrama 2D.

## Secciones

- **Explore**: escalas, modos, acordes y tríadas. Compara dos escalas o dos modos sobre la misma tónica y ve qué notas cambian. Filtra por grupo de cuerdas, inversión y zona de trastes. Pulsa una nota para oírla y ver dónde más aparece.
- **Build**: construye un acorde parte por parte (3ª, 5ª, 7ª, 9ª, 11ª, 13ª) y escucha qué aporta cada nota.
- **Harmony**: círculo de quintas, acordes diatónicos, progresiones paso a paso y cómo se mueve la mano entre un acorde y el siguiente.
- **Train**: entrenamiento de oído con acordes (tipo de acorde) e intervalos (distancia entre dos notas).

Además: tres niveles (Essentials, Intermediate, Advanced) que deciden cuánto se ofrece, seis afinaciones, notación en letras o solfeo, sonido con Web Audio y enlaces para compartir la selección. Con la vista 2D se puede navegar entre notas con el teclado (flechas y Enter).

## Requisitos

- Node.js 22 (`nvm use` lee `.nvmrc`)
- npm

## Desarrollo

```bash
npm ci
npm run dev
```

## Comprobaciones

```bash
npm run typecheck   # tipos de TypeScript
npm test            # tests de teoría e interfaz (Vitest + happy-dom)
npm run build       # tipos + versión de producción en dist/
```

## Estructura

- `src/theory/`: teoría pura (notas, escalas, acordes, formas en el mástil, constructor, entrenamiento), sin DOM ni Three.js, con sus tests.
- `src/state.ts`, `src/selection.ts`: lo que eligió el usuario y lo que se deriva de ello (qué notas se ven y de qué color). Las vistas 3D y 2D consumen el mismo cálculo.
- `src/scene/`: dibujo del mástil. Three.js solo se carga cuando se usa la vista 3D.
- `src/ui.ts`, `src/harmony.ts`, `src/train*.ts`, `src/sound.ts`: controles y paneles. `src/styles/`: estilos por componente.
- `src/audio.ts`, `src/playback.ts`: sonido de cuerda pulsada, sin librerías.

## Tecnologías

TypeScript, Vite, Three.js, Web Audio API, Vitest y happy-dom (solo para los tests).

## Despliegue

La aplicación se despliega en GitHub Pages con GitHub Actions al hacer push a `main`; los tests y la compilación se ejecutan antes. Los pull requests ejecutan las mismas comprobaciones.
