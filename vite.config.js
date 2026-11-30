import { defineConfig } from 'vite';

// Относительный base: сборка открывается и с корня домена, и из подпапки GitHub Pages (/tirek-site/)
export default defineConfig({
  base: './',
  resolve: {
    // @/ — основной src/: 3D-версия берёт оттуда общие модули и стили
    alias: { '@': new URL('./src', import.meta.url).pathname },
  },
  build: {
    // three.js (~600 КБ) грузится динамически вместе со сценами; лимит предупреждения под него
    chunkSizeWarningLimit: 700,
    rolldownOptions: {
      // Две страницы: фото-версия в корне и 3D-версия по пути /3d
      input: {
        main: new URL('./index.html', import.meta.url).pathname,
        '3d': new URL('./3d/index.html', import.meta.url).pathname,
      },
      output: {
        // Отдельный именованный чанк three.js: кэшируется независимо от кода сцен
        codeSplitting: {
          groups: [{ name: 'three', test: /node_modules[\\/]three[\\/]/ }],
        },
      },
    },
  },
});
