// Вход в 3D-режим. Загружается отдельным файлом только по нажатию в меню — обычная игра не тяжелеет.
import '@fontsource/cormorant/cyrillic-600.css';
import '@fontsource/cormorant/cyrillic-ext-600.css';
import '@fontsource/cormorant/latin-600.css';
import '@fontsource/alegreya/cyrillic-500.css';
import '@fontsource/alegreya/cyrillic-ext-500.css';
import '@fontsource/alegreya/latin-500.css';
import './ui/souls.css';
import { SoulsGame } from './game';

export async function playSouls(onExit: () => void, at: 'hub' | 'world' = 'hub') {
  const g = new SoulsGame(onExit);
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__souls = g;
  await g.start(at);
}
