import {defineConfig} from 'vite';
import vue from '@vitejs/plugin-vue';
import {createSvgIconsPlugin} from 'vite-plugin-svg-icons';
import {readFileSync} from 'node:fs';
import path from 'node:path';

const readLocale = (name) => JSON.parse(readFileSync(path.resolve(__dirname, `public/locales/${name}.json`), 'utf8'));

export default defineConfig(({mode}) => {
  // `--mode demo`: один HTML-файл без бэкенда (dev/build-demo.mjs, src/demo).
  const demo = mode === 'demo';

  return {
    base: demo ? './' : '/',
    define: demo ? {__DEMO_LOCALES__: JSON.stringify({ru: readLocale('ru'), en: readLocale('en'), ky: readLocale('ky')})} : {},
    plugins: [
      vue(),
      createSvgIconsPlugin({
        iconDirs: [path.resolve(__dirname, 'src/assets/images/sprites/svg')],
        symbolId: '[name]',
      }),
    ],
    resolve: {
      alias: [
        // Демо-модуль живёт только в demo-сборке; остальные получают заглушку без кода.
        {find: /^@\/demo$/, replacement: path.resolve(__dirname, demo ? 'src/demo/index.js' : 'src/demo/stub.js')},
        {find: '@', replacement: path.resolve(__dirname, 'src')},
      ],
    },
    server: {
      port: 8080,
    },
    build: demo
      ? {
        outDir: 'dist-demo',
        emptyOutDir: true,
        // Всё в один js и один css, картинки и шрифты как data URI: файл открывают с диска.
        assetsInlineLimit: 64 * 1024 * 1024,
        cssCodeSplit: false,
        modulePreload: false,
        rolldownOptions: {output: {codeSplitting: false}},
      }
      : {
        outDir: 'dist',
      },
  };
});
