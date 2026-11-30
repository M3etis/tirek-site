import { defineConfig } from 'vite';

// Относительный base: сборка открывается и с корня домена, и из подпапки GitHub Pages (/tirek-site/)
export default defineConfig({
  base: './',
});
