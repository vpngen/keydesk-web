import {isDevOrStageHost} from '@/const/api';
import {demoKnob} from '@/demo';

/**
 * Дев-ручка адресной строки (?name=value) или настройки демо-файла. Только на
 * dev/stage/демо: на боевом хосте всегда null, что бы ни стояло в адресе.
 */
export function devKnob(name) {
  if (!isDevOrStageHost) return null;
  return new URLSearchParams(window.location.search).get(name) ?? demoKnob(name);
}
