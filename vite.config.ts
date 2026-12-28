import { defineConfig } from 'vite';

export default defineConfig({
  // Relativa para que funcione bajo cualquier subruta (github.io/<repo>/) sin depender del nombre del repo
  base: './',
});
