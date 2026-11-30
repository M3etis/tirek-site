import { defineConfig } from 'vite';

// Относительный base: сборка открывается и с корня домена, и из подпапки GitHub Pages (/tirek-site/)
export default defineConfig({
  base: './',
  build: {
    // three.js (~600 КБ) грузится динамически вместе со сценами; лимит предупреждения под него
    chunkSizeWarningLimit: 700,
    rolldownOptions: {
      output: {
        // Отдельный именованный чанк three.js: кэшируется независимо от кода сцен
        codeSplitting: {
          groups: [{ name: 'three', test: /node_modules[\\/]three[\\/]/ }],
        },
      },
    },
  },
});
