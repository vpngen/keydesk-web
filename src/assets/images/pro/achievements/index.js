/**
 * Стикеры ачивок и реакций: <id>.<ru|en>.webp (подпись вшита в картинку, поэтому
 * по файлу на язык). Источник - страница Наталии «Ачивки в ключницу», WebP 640 px
 * по ширине из lossless-оригиналов (cwebp -q 82). Без файла на текущем языке
 * берётся русский.
 */
const files = import.meta.glob('./*.webp', {eager: true, import: 'default'});

export function stickerFor(id, locale) {
  const candidates = [`./${id}.${locale}.webp`, `./${id}.ru.webp`];
  const hit = candidates.find((name) => files[name]);
  return hit ? files[hit] : '';
}
