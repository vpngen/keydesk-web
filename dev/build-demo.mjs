#!/usr/bin/env node
/**
 * Собирает кейдеск в один HTML-файл без бэкенда: dist-demo/keydesk-demo.html.
 *
 *     node dev/build-demo.mjs
 *
 * Файл открывается двойным кликом (file://), работает в режиме демо
 * (src/demo): бэкенд внутри браузера, панель управления справа внизу.
 * Шаги: `vite build --mode demo` (всё инлайнится в один js и один css,
 * картинки и шрифты - как data URI), затем js и css вшиваются в index.html.
 */
import {execFileSync} from 'node:child_process';
import {existsSync, readFileSync, statSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'dist-demo');
const vite = path.join(root, 'node_modules', '.bin', 'vite');

execFileSync(vite, ['build', '--mode', 'demo'], {cwd: root, stdio: 'inherit'});

const indexPath = path.join(outDir, 'index.html');
let html = readFileSync(indexPath, 'utf8');

const inline = (relative) => readFileSync(path.join(outDir, relative), 'utf8');

html = html.replace(
  /<script type="module"[^>]*\ssrc="\.\/(assets\/[^"]+\.js)"><\/script>/g,
  (_, file) => `<script type="module">${inline(file).replace(/<\/script/gi, '<\\/script')}</script>`,
);
html = html.replace(
  /<link rel="stylesheet"[^>]*\shref="\.\/(assets\/[^"]+\.css)">/g,
  (_, file) => `<style>${inline(file).replace(/<\/style/gi, '<\\/style')}</style>`,
);
html = html.replace(/<link rel="modulepreload"[^>]*>\n?/g, '');

const leftovers = html.match(/(?:src|href)="\.\/assets\/[^"]+"/g);
if (leftovers) {
  console.error('demo build: not everything was inlined:', leftovers);
  process.exit(1);
}

const target = path.join(outDir, 'keydesk-demo.html');
writeFileSync(target, html);
if (!existsSync(target)) process.exit(1);
console.log(`\n${path.relative(root, target)}  ${(statSync(target).size / 1024 / 1024).toFixed(1)} MB`);
