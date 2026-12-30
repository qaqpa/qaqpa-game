// Сенсорное управление 3D-режимом: слева джойстик, справа — камера (провести пальцем) и кнопки.
import { input } from '../../input/InputManager';
import { soulsInput, type Action } from '../../input/soulsInput';
import { el } from '../../ui/dom';

export class SoulsTouch {
  readonly root = el('div', 'sl-touch');
  private off: () => void;

  constructor(parent: HTMLElement) {
    const left = el('div', 'zone l'), right = el('div', 'zone r'), base = el('div', 'base', '<i></i>');
    const knob = base.firstElementChild as HTMLElement;
    left.append(base);
    let id: number | null = null, ox = 0, oy = 0;
    const end = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = null;
      input.setTouchMove(0, 0);
      base.classList.remove('on');
      knob.style.transform = '';
    };
    left.addEventListener('pointerdown', (e) => {
      if (id !== null) return;
      id = e.pointerId;
      left.setPointerCapture(id);
      ox = e.clientX;
      oy = e.clientY;
      base.style.left = `${ox}px`;
      base.style.top = `${oy}px`;
      base.classList.add('on');
    });
    left.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      const R = 58, dx = e.clientX - ox, dy = e.clientY - oy, k = Math.min(1, R / (Math.hypot(dx, dy) || 1));
      knob.style.transform = `translate(${dx * k}px,${dy * k}px)`;
      input.setTouchMove((dx * k) / R, (dy * k) / R);
    });
    left.addEventListener('pointerup', end);
    left.addEventListener('pointercancel', end);
    let rid: number | null = null, rx = 0, ry = 0;
    right.addEventListener('pointerdown', (e) => {
      if (rid !== null) return;
      rid = e.pointerId;
      right.setPointerCapture(rid);
      rx = e.clientX;
      ry = e.clientY;
    });
    right.addEventListener('pointermove', (e) => {
      if (e.pointerId !== rid) return;
      soulsInput.touchLook(e.clientX - rx, e.clientY - ry);
      rx = e.clientX;
      ry = e.clientY;
    });
    const rend = (e: PointerEvent) => e.pointerId === rid && (rid = null);
    right.addEventListener('pointerup', rend);
    right.addEventListener('pointercancel', rend);
    const btns = el('div', 'btns');
    const defs: [Action | 'block' | 'sprint', string][] = [['light', '⚔'], ['roll', '»'], ['heavy', '⚒'], ['block', '⛨'], ['parry', '✦'], ['heal', '✚'], ['art', '✸'], ['lock', '⌖'], ['interact', '✋'], ['pause', '❚❚'], ['sprint', '⇈']];
    for (const [a, icon] of defs) {
      const b = el('button', `tb ${a}`, icon);
      b.setAttribute('aria-label', a);
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        soulsInput.touch(a, true);
        b.classList.add('down');
      });
      const up = () => {
        soulsInput.touch(a, false);
        b.classList.remove('down');
      };
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
      b.addEventListener('pointerleave', up);
      btns.append(b);
    }
    this.root.append(left, right, btns);
    parent.append(this.root);
    const wake = (e: PointerEvent) => e.pointerType === 'touch' && this.root.classList.add('on');
    window.addEventListener('pointerdown', wake);
    if (input.touchActive) this.root.classList.add('on');
    this.off = () => window.removeEventListener('pointerdown', wake);
  }

  dispose() {
    this.off();
    input.setTouchMove(0, 0);
    this.root.remove();
  }
}
