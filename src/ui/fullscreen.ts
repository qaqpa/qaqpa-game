// Полноэкранный режим. Браузеры разрешают его только после действия игрока,
// поэтому включаем на первом касании / клике / нажатии клавиши, а дальше — кнопкой в углу.
// На iPhone Safari не даёт полноэкранный режим страницам: там показываем подсказку
// «Поделиться → На экран Домой» (тогда игра открывается без панелей браузера, см. manifest).
import { t } from '../i18n';
import { onSettingsChange } from '../save/state';
import { el } from './dom';

// Старые Safari (iPad) знают только версии функций с префиксом webkit
type FsDoc = Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => Promise<void> };
type FsEl = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };
type LockableOrientation = ScreenOrientation & { lock?: (o: string) => Promise<void> };

const doc = document as FsDoc;
const root = document.documentElement as FsEl;

const isFs = () => !!(doc.fullscreenElement || doc.webkitFullscreenElement);
const canFs = () => !!(root.requestFullscreen || root.webkitRequestFullscreen);
/** Игра уже открыта с экрана «Домой» (без панелей браузера) */
const standalone = () => window.matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
const isIPhone = () => /iPhone|iPod/.test(navigator.userAgent);

async function enter() {
  try {
    if (root.requestFullscreen) await root.requestFullscreen({ navigationUI: 'hide' });
    else await root.webkitRequestFullscreen?.();
    // на телефонах и планшетах (Android) закрепляем горизонтальную ориентацию
    if (window.matchMedia('(pointer: coarse)').matches) {
      await (screen.orientation as LockableOrientation | undefined)?.lock?.('landscape');
    }
  } catch {
    /* браузер отказал — игра просто продолжается в окне */
  }
}

async function exit() {
  try {
    if (document.exitFullscreen) await document.exitFullscreen();
    else await doc.webkitExitFullscreen?.();
  } catch {
    /* уже не в полноэкранном режиме */
  }
}

export function initFullscreen() {
  if (standalone()) return;

  if (!canFs()) {
    if (isIPhone()) showIosTip();
    return;
  }

  // ── автоматически: при первом действии игрока ──
  const auto = (e: Event) => {
    if (e instanceof KeyboardEvent && e.key === 'Escape') return;
    off();
    if (!isFs()) void enter();
  };
  const events = ['click', 'touchend', 'keydown'] as const;
  const off = () => events.forEach((n) => window.removeEventListener(n, auto, true));
  events.forEach((n) => window.addEventListener(n, auto, true));

  // ── кнопка в правом верхнем углу ──
  const btn = el('button', 'fs-btn');
  const draw = () => {
    const on = isFs();
    btn.innerHTML = on
      ? '<svg viewBox="0 0 24 24"><path d="M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6"/></svg>'
      : '<svg viewBox="0 0 24 24"><path d="M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6"/></svg>';
    btn.setAttribute('aria-label', t(on ? 'fs_exit' : 'fs_enter'));
    btn.title = t(on ? 'fs_exit' : 'fs_enter');
  };
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    off(); // ручное управление отменяет автоматическое
    void (isFs() ? exit() : enter());
  });
  document.addEventListener('fullscreenchange', draw);
  document.addEventListener('webkitfullscreenchange', draw);
  onSettingsChange(draw);
  draw();
  document.body.appendChild(btn);
}

function showIosTip() {
  const KEY = 'qaqpa.iosTip';
  if (localStorage.getItem(KEY)) return;
  const tip = el('div', 'ios-tip');
  const close = () => {
    tip.remove();
    localStorage.setItem(KEY, '1');
  };
  tip.textContent = t('fs_ios');
  tip.addEventListener('click', close);
  document.body.appendChild(tip);
  setTimeout(close, 9000);
}

/** Просьба повернуть телефон горизонтально (показывается через CSS только в портретной ориентации) */
export function initRotateHint() {
  const box = el('div', 'rotate-hint');
  const draw = () => {
    box.innerHTML = `<div class="rotate-phone"></div><div>${t('rotate_hint')}</div>`;
  };
  draw();
  onSettingsChange(draw);
  document.body.appendChild(box);
}
