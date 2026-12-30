// Контент 3D-режима: главы, реплики, страницы шежіре. Проверяется при загрузке режима.
import raw from './souls.json';
import hallRaw from './world/hall.json';
import greece from './world/greece.json';
import turkiye from './world/turkiye.json';
import japan from './world/japan.json';
import korea from './world/korea.json';
import france from './world/france.json';
import egypt from './world/egypt.json';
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

/** Казахстанская линия — по порядку времени */
export const MAIN = ['tomyris', 'otrar', 'orbulak', 'steppe'];

/** Страна «Всемирной истории»: три главы и свои вопросы */
export interface Country {
  id: string;
  name: Localized;
  blurb: Localized;
  speakers: Record<string, Localized>;
  chapters: Record<string, SoulsChapter>;
  questions: Record<string, Question>;
}
export const countries = [greece, turkiye, japan, korea, france, egypt] as unknown as Country[];
export const worldHall = hallRaw as unknown as { title: Localized; first: SoulsLine[]; talk: SoulsLine[]; final: SoulsLine[]; gate: SoulsLine[]; speakers: Record<string, Localized> };
export const countryOf = (chapter: string) => countries.find((c) => c.chapters[chapter]);

// Главы стран вливаются в общий список; у каждого командира («foe») — имя босса его главы
Object.assign(souls.speakers, worldHall.speakers);
for (const c of countries) {
  Object.assign(souls.speakers, c.speakers);
  Object.assign(souls.questions, c.questions);
  Object.assign(souls.chapters, c.chapters);
}
for (const [id, ch] of Object.entries(souls.chapters)) {
  if (!ch.gate.length) ch.gate = worldHall.gate;
  souls.speakers[`foe:${id}`] = ch.boss;
  for (const l of [...ch.bossIntro, ch.rage]) if (l.speaker === 'foe') l.speaker = `foe:${id}`;
}

export const soulsQuestion = (id: string): Question | undefined => souls.questions[id] ?? findClassic(id);

/** Вопросы для костра: история Казахстана (новые + из трёх классических глав) */
export const kzQuestions = [...Object.keys(raw.questions).filter((q) => !countries.some((c) => c.questions[q])), ...Object.values(classic).flatMap((c) => Object.keys(c.questions))];
/** У костра в главе другой страны спрашивают об этой стране, в Зале народов — обо всех */
export const poolFor = (level: string) => {
  if (level === 'world') return countries.flatMap((c) => Object.keys(c.questions));
  const c = countryOf(level);
  return c ? Object.keys(c.questions) : kzQuestions;
};
/** Куда возвращаться из главы */
export const homeOf = (level: string) => (countryOf(level) ? 'world' : 'hub');

for (const [id, q] of Object.entries(souls.questions)) {
  if (q.options.length !== 4) console.error(`[souls] ${id}: нужно ровно 4 варианта`);
  if (!q.source) console.error(`[souls] ${id}: нет source`);
}
for (const [id, c] of Object.entries(souls.chapters)) {
  for (const q of c.questions) if (!soulsQuestion(q)) console.error(`[souls] ${id}: нет вопроса ${q}`);
  for (const l of [...c.intro, ...c.gate, ...c.bossIntro, ...c.outro]) if (!souls.speakers[l.speaker]) console.error(`[souls] ${id}: нет спикера ${l.speaker}`);
}
