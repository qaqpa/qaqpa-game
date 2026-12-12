// Карточка статуи в Зале славы (DOM): имя, эпоха, звёзды и крупная кнопка «Войти в эпоху».
// В режиме камеры кнопку нажимает стояние перед статуей (кольцо прогресса) или жест «открыть рот».
import { L, t } from '../i18n';
import type { Statue } from '../content/types';
import { el, escapeHtml } from './dom';

class StatueCard {
  private root = el('div', 'statue-card');
  private banner = el('div', 'hall-banner');
  private currentId: string | null = null;
  private btn: HTMLButtonElement | null = null;

  mount(parent: HTMLElement) {
    parent.append(this.banner, this.root);
  }

  /** Заголовок зала и подсказка управления */
  showBanner(on: boolean, hint = '') {
    this.banner.innerHTML = `<div class="hall-title">${t('hall_title')}</div><div class="hall-hint">${escapeHtml(hint)}</div>`;
    this.banner.classList.toggle('show', on);
  }

  show(statue: Statue, stars: number, onEnter: () => void) {
    if (this.currentId === statue.id) return;
    this.currentId = statue.id;
    this.banner.classList.add('under-card'); // заголовок зала не закрывает статую
    const starRow = statue.chapter ? `<div class="sc-stars">${[1, 2, 3].map((i) => `<span class="${i <= stars ? 'on' : ''}">★</span>`).join('')}</div>` : '';
    this.root.innerHTML = `
      <div class="sc-name">${escapeHtml(L(statue.name))}</div>
      <div class="sc-era">${escapeHtml(L(statue.era))}</div>
      ${starRow}`;
    this.btn = null;
    if (statue.chapter) {
      const b = el('button', 'btn btn-primary sc-enter');
      b.innerHTML = `<span class="btn-label">▶ ${t('hall_enter')}</span><span class="dwell-fill"></span>`;
      b.dataset.dwell = '';
      b.addEventListener('click', onEnter);
      this.root.appendChild(b);
      this.btn = b;
    } else {
      this.root.appendChild(el('div', 'sc-locked', `🔒 ${t('statue_locked')}`));
    }
    this.root.classList.add('show');
  }

  /** Карточка NPC (Шал Шежіреші): имя, подпись и кнопка «Поговорить» */
  showNpc(id: string, name: string, sub: string, label: string, onTalk: () => void) {
    if (this.currentId === id) return;
    this.currentId = id;
    this.banner.classList.add('under-card');
    this.root.innerHTML = `<div class="sc-name">${escapeHtml(name)}</div><div class="sc-era">${escapeHtml(sub)}</div>`;
    const b = el('button', 'btn btn-primary sc-enter');
    b.innerHTML = `<span class="btn-label">💬 ${escapeHtml(label)}</span><span class="dwell-fill"></span>`;
    b.dataset.dwell = '';
    b.addEventListener('click', onTalk);
    this.root.appendChild(b);
    this.btn = b;
    this.root.classList.add('show');
  }

  /** Прогресс «стояния» перед статуей (0..1) — заполняет кнопку */
  setProgress(p: number) {
    this.btn?.style.setProperty('--dwell', String(Math.min(1, Math.max(0, p))));
  }

  hide() {
    this.banner.classList.remove('under-card');
    this.currentId = null;
    this.btn = null;
    this.root.classList.remove('show');
  }
}

export const statueCard = new StatueCard();
