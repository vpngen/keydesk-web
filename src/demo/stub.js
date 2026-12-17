/**
 * Заглушка демо-режима для всех сборок, кроме `--mode demo`: vite.config.js
 * подменяет `@/demo` на этот файл, поэтому ни байта из src/demo/ в обычный
 * бандл не попадает. Сигнатуры совпадают с index.js.
 */

export const IS_DEMO = false;

export function demoKnob() {
  return null;
}

export function demoMessages() {
  return null;
}

export function demoAchievementKeys(keys) {
  return keys;
}

export async function loadDemo() {
  return null;
}
