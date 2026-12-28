# 3D Guitar Theory

Una aplicación interactiva para explorar teoría musical sobre el mástil de la guitarra. Visualiza escalas, modos, acordes e intervalos en una vista 3D o en un diagrama 2D.

## Funciones

- Explorar escalas, modos, acordes y tríadas.
- Cambiar entre vistas 3D y 2D.
- Elegir la tonalidad, la forma y, según el nivel, filtrar por grupo de cuerdas, inversión y zona de trastes.
- Consultar las notas, fórmulas y funciones armónicas de lo que se muestra.
- Explorar la armonía con acordes diatónicos y progresiones.
- Escuchar notas y acordes con reproducción de audio.
- Cambiar la notación entre nombres de nota y solfeo.
- Compartir una selección mediante un enlace.
- Elegir entre los niveles Essentials, Intermediate y Advanced.

## Requisitos

- Node.js 22
- npm

## Desarrollo

Instala las dependencias:

```bash
npm ci

```
Inicia el servidor de desarrollo:

npm run dev

Comprobaciones y compilación
Verifica los tipos de TypeScript:

npm run typecheck

Genera la versión de producción en dist/:

npm run build

Tecnologías
TypeScript
Vite
Three.js
Web Audio API
Despliegue
La aplicación se despliega en GitHub Pages mediante GitHub Actions cuando se hace push a la rama main.