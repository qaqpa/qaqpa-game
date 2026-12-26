// Сохранение 3D-режима «Рух сынағы» (отдельный ключ localStorage).
import type { QualityId } from '../souls/engine/quality';

export interface SoulsSave {
  ruh: number;
  stats: { hp: number; stamina: number; damage: number };
  /** пройденные главы, найденные страницы, зажжённые костры */
  done: string[];
  pages: string[];
  fires: string[];
  /** глава → прибавка к урону за вопросы у врат */
  buff: Record<string, number>;
  drop: { level: string; x: number; z: number; ruh: number } | null;
  /** последний костёр в каждой главе */
  last: Record<string, string>;
  /** что уже показывали: разговоры, подсказки, выход босса */
  seen: string[];
  /** сколько раз герой пал у босса главы (включает поддержку) */
  falls: Record<string, number>;
  /** сколько раз отвечали на вопрос (чтобы чередовать) */
  asked: Record<string, number>;
  quality: 'auto' | QualityId;
}

const KEY = 'qaqpa.souls.v1';
const fresh = (): SoulsSave => ({ ruh: 0, stats: { hp: 0, stamina: 0, damage: 0 }, done: [], pages: [], fires: [], buff: {}, drop: null, last: {}, seen: [], falls: {}, asked: {}, quality: 'auto' });

function load(): SoulsSave {
  try {
    return { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return fresh();
  }
}

export const save: SoulsSave = load();

export function store() {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // приватный режим браузера: играем без сохранения
  }
}

export function resetSave() {
  const q = save.quality;
  Object.assign(save, fresh(), { quality: q });
  store();
}

export const add = (list: string[], id: string) => {
  if (list.includes(id)) return false;
  list.push(id);
  store();
  return true;
};
