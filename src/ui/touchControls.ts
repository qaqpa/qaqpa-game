// Сенсорное управление для телефонов и планшетов: джойстик слева, кнопки справа.
// Ничего не делает с игрой напрямую — только передаёт команды в InputManager.
// Стрельба в бою при касаниях автоматическая (как в режиме камеры), поэтому кнопок немного.
import { input } from '../input/InputManager';
import { currentScene } from '../game/stage';
import { t } from '../i18n';
import { onSettingsChange } from '../save/state';
import { el } from './dom';

/** Доля радиуса джойстика, в пределах которой персонаж стоит */
const DEAD_ZONE = 0.18;

/** Экраны, поверх которых джойстик не нужен (меню, катсцены, заставки) */
const OVERLAYS = '.screen.in, .cutscene.active, .title-card, .death.show';

export function initTouchControls() {
  const root = el('div', 'touch hidden');
  const zone = el('div', 'touch-zone');
  const base = el('div', 'touch-base');
  const knob = el('div', 'touch-knob');
  base.appendChild(knob);
  zone.appendChild(base);

  const attack = el('button', 'touch-btn attack', '⚔');
  const dash = el('button', 'touch-btn dash', '»');
  const btns = el('div', 'touch-btns');
  btns.append(dash, attack);
  root.append(zone, btns);
  document.body.appendChild(root);

  const labels = () => {
    attack.setAttribute('aria-label', t('touch_attack'));
    dash.setAttribute('aria-label', t('touch_dash'));
  };
  labels();
  onSettingsChange(labels);

  // ── джойстик: появляется там, где коснулся палец ──
  let pid: number | null = null;
  let ox = 0, oy = 0;
  const radius = () => Math.max(38, Math.min(70, window.innerHeight * 0.13));

  const release = () => {
    pid = null;
    input.setTouchMove(0, 0);
    knob.style.transform = '';
    base.classList.remove('active');
    base.style.left = base.style.top = '';
  };

  zone.addEventListener('pointerdown', (e) => {
    if (pid !== null) return;
    e.preventDefault();
    input.touchActive = true;
    pid = e.pointerId;
    zone.setPointerCapture(e.pointerId);
    const r = zone.getBoundingClientRect();
    ox = e.clientX;
    oy = e.clientY;
    base.style.left = `${ox - r.left}px`;
    base.style.top = `${oy - r.top}px`;
    base.classList.add('active');
  });
  zone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pid) return;
    const R = radius();
    let dx = e.clientX - ox, dy = e.clientY - oy;
    const len = Math.hypot(dx, dy);
    if (len > R) {
      dx = (dx / len) * R;
      dy = (dy / len) * R;
    }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const k = Math.min(1, len / R);
    input.setTouchMove(k < DEAD_ZONE ? 0 : dx / R, k < DEAD_ZONE ? 0 : dy / R);
  });
  zone.addEventListener('pointerup', (e) => e.pointerId === pid && release());
  zone.addEventListener('pointercancel', (e) => e.pointerId === pid && release());

  // ── кнопки: срабатывают сразу при касании ──
  const press = (b: HTMLElement, action: () => void) => {
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      input.touchActive = true;
      action();
      b.classList.add('pressed');
    });
    const up = () => b.classList.remove('pressed');
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('pointerleave', up);
  };
  press(attack, () => input.pressAttack());
  press(dash, () => input.pressDash());

  // ── показывать только в игре и только при управлении касаниями ──
  setInterval(() => {
    const show = input.touchActive && currentScene !== null && !document.querySelector(OVERLAYS);
    root.classList.toggle('hidden', !show);
    root.dataset.scene = currentScene ?? '';
    if (!show && pid !== null) release();
  }, 200);
}
