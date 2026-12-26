// Контент 3D-режима: главы, реплики, страницы шежіре. Проверяется при загрузке режима.
import raw from './souls.json';
import { chapters as classic, findQuestion as findClassic } from './index';
import type { Localized } from '../i18n';
import type { Question } from './types';

export interface SoulsLine { speaker: string; text: Localized }
export interface SoulsPage { title: Localized; text: Localized; source: string; verified: boolean }
export interface SoulsChapter {
  title: Localized;
  year: string;
  place: Localized;
  boss: Localized;
  questions: string[];
  intro: SoulsLine[];
  gate: SoulsLine[];
  bossIntro: SoulsLine[];
  rage: SoulsLine;
  outro: SoulsLine[];
  pages: Record<string, SoulsPage>;
}

export const souls = raw as unknown as {
  speakers: Record<string, Localized>;
  hub: { title: Localized; first: SoulsLine[]; talk: SoulsLine[][]; final: SoulsLine[] };
  chapters: Record<string, SoulsChapter>;
  questions: Record<string, Question>;
};

export const soulsQuestion = (id: string): Question | undefined => souls.questions[id] ?? findClassic(id);

/** Все вопросы для костра: новые + из трёх классических глав */
export const allQuestions = [...Object.keys(souls.questions), ...Object.values(classic).flatMap((c) => Object.keys(c.questions))];

for (const [id, q] of Object.entries(souls.questions)) {
  if (q.options.length !== 4) console.error(`[souls] ${id}: нужно ровно 4 варианта`);
  if (!q.source) console.error(`[souls] ${id}: нет source`);
}
for (const [id, c] of Object.entries(souls.chapters)) {
  for (const q of c.questions) if (!soulsQuestion(q)) console.error(`[souls] ${id}: нет вопроса ${q}`);
  for (const l of [...c.intro, ...c.gate, ...c.bossIntro, ...c.outro]) if (!souls.speakers[l.speaker]) console.error(`[souls] ${id}: нет спикера ${l.speaker}`);
}
