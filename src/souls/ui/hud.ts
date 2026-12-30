// Экранный интерфейс 3D-режима (DOM): полоски, полоса босса, подсказки, титры, реплики.
import * as THREE from 'three';
import { DIALOGUE } from '../../config';
import { L, t, type Key } from '../../i18n';
import { soulsInput, type Action } from '../../input/soulsInput';
import { sfx } from '../../audio/sfx';
import { el } from '../../ui/dom';
import { souls, type SoulsLine } from '../../content/souls';
import type { Enemy } from '../combat/enemy';
import type { Player } from '../combat/player';

const PITCH: Record<string, number> = { aksakal: 0.7, sarbaz: 1.1, sabalaq: 1.25, zhangir: 0.85, tole: 0.75, kaldan: 0.65, sharysh: 0.55, commander: 0.55, noyon: 0.6, narrator: 0.9 };

/** Название клавиши или кнопки для действия — по текущему устройству */
export function keyName(a: Action | 'move' | 'look' | 'block' | 'sprint'): string {
  const d = soulsInput.device;
  const keys: Record<typeof a, string> = { move: 'WASD', look: t('souls_mouse'), light: `${t('souls_lmb')} / J`, heavy: 'K', roll: 'Space', parry: 'F', heal: 'R', lock: 'Q', interact: 'E', pause: 'Esc', art: 'X', block: `${t('souls_rmb')} / C`, sprint: 'Shift' };
  const pad: Record<typeof a, string> = { move: 'L', look: 'R', light: 'RB', heavy: 'RT', roll: 'B', parry: 'LT', heal: 'X', lock: 'R3', interact: 'A', pause: 'Start', art: 'Y', block: 'LB', sprint: 'L3' };
  const touch: Record<typeof a, string> = { move: '◉', look: '↔', light: '⚔', heavy: '⚒', roll: '»', parry: '✦', heal: '✚', lock: '⌖', interact: '✋', pause: '❚❚', art: '✸', block: '⛨', sprint: '⇈' };
  return d === 'pad' ? pad[a] : d === 'touch' ? touch[a] : keys[a];
}

export function fill(key: Key) {
  return t(key).replace(/\{(\w+)\}/g, (_, k: string) => `<b>${keyName(k as Action)}</b>`);
}

const v = new THREE.Vector3();

export class SoulsHud {
  readonly root = el('div', 'souls');
  private bars = el('div', 'sl-bars');
  private hp = this.bar('hp');
  private st = this.bar('st');
  private art = el('div', 'sl-art', '<i></i>');
  private flask = el('div', 'sl-flask');
  private ruh = el('div', 'sl-ruh');
  private boss = el('div', 'sl-boss');
  private lockEl = el('div', 'sl-lock');
  private prompt = el('div', 'sl-prompt');
  private hint = el('div', 'sl-hint');
  private banner = el('div', 'sl-banner');
  private toastEl = el('div', 'sl-toast');
  private sub = el('div', 'sl-sub');
  private pool: HTMLDivElement[] = [];
  private hpLag = 1;
  private ruhShown = 0;
  private cache = new Map<string, string>();
  private skipLine: (() => void) | null = null;

  constructor(parent: HTMLElement) {
    this.flask.innerHTML = `<svg viewBox="0 0 24 30"><path d="M9 1h6v4l5 7c2 3 3 6 2 10-1 5-5 7-10 7S3 27 2 22c-1-4 0-7 2-10l5-7z"/></svg><span></span>`;
    this.boss.innerHTML = `<div class="n"></div><div class="sum"></div><div class="b"><i class="lag"></i><i class="f"></i></div><div class="ps"><i></i></div>`;
    this.bars.append(this.hp.root, this.st.root, this.art);
    this.root.append(el('div', 'sl-bar-top'), el('div', 'sl-bar-bot'), this.bars, this.flask, this.ruh, this.boss, this.lockEl, this.prompt, this.hint, this.toastEl, this.banner, this.sub);
    parent.append(this.root);
    this.sub.addEventListener('click', () => this.skipLine?.());
    this.play(false);
  }

  private bar(cls: string) {
    const root = el('div', `sl-bar ${cls}`), lag = el('i', 'lag'), f = el('i', 'f');
    root.append(lag, f);
    return { root, lag, f };
  }

  /** Менять DOM только когда значение изменилось — иначе браузер зря пересчитывает раскладку */
  private set(key: string, val: string, apply: () => void) {
    if (this.cache.get(key) === val) return;
    this.cache.set(key, val);
    apply();
  }

  /** Боевой интерфейс виден только во время игры */
  play(on: boolean) {
    this.root.classList.toggle('playing', on);
  }

  cinema(on: boolean) {
    this.root.classList.toggle('cinema', on);
  }

  update(dt: number, p: Player, ruh: number, enemies: Enemy[], cam: THREE.PerspectiveCamera, w: number, h: number) {
    const frac = Math.max(0, p.hp / p.maxHp), st = Math.max(0, p.stamina / p.maxStamina);
    this.hpLag += (frac - this.hpLag) * Math.min(1, dt * (frac < this.hpLag ? 2.2 : 12));
    const pc = (x: number) => `scaleX(${x.toFixed(3)})`;
    this.set('hpw', String(Math.round(150 + p.maxHp * 1.5)), () => (this.hp.root.style.width = `${Math.round(150 + p.maxHp * 1.5)}px`));
    this.set('stw', String(Math.round(130 + p.maxStamina)), () => (this.st.root.style.width = `${Math.round(130 + p.maxStamina)}px`));
    this.set('hp', pc(frac), () => (this.hp.f.style.transform = pc(frac)));
    this.set('hpl', pc(this.hpLag), () => (this.hp.lag.style.transform = pc(this.hpLag)));
    this.set('st', pc(st), () => (this.st.f.style.transform = pc(st)));
    this.set('low', String(frac < 0.3), () => this.root.classList.toggle('low', frac < 0.3));
    this.set('fl', String(p.flasks), () => {
      this.flask.lastElementChild!.textContent = String(p.flasks);
      this.flask.classList.toggle('empty', p.flasks === 0);
    });
    this.set('art', pc(p.spirit), () => ((this.art.firstElementChild as HTMLElement).style.transform = pc(p.spirit)));
    this.set('artf', p.spirit >= 1 ? keyName('art') : '', () => {
      this.art.classList.toggle('full', p.spirit >= 1);
      this.art.dataset.key = keyName('art');
    });
    this.ruhShown += (ruh - this.ruhShown) * Math.min(1, dt * 5);
    if (Math.abs(ruh - this.ruhShown) < 0.6) this.ruhShown = ruh;
    this.set('ruh', String(Math.round(this.ruhShown)), () => (this.ruh.innerHTML = `<small>${t('souls_ruh')}</small>${Math.round(this.ruhShown)}`));

    // полоски над врагами и метка захвата
    let n = 0;
    const project = (out: THREE.Vector3) => {
      out.project(cam);
      return out.z < 1 && Math.abs(out.x) < 1.05 && Math.abs(out.y) < 1.05;
    };
    for (const e of enemies) {
      if (e.boss || e.barT <= 0) continue;
      e.figure.headPoint(v);
      v.y += 0.34;
      if (!project(v)) continue;
      let d = this.pool[n];
      if (!d) {
        this.pool.push((d = el('div', 'sl-ehp', '<i class="lag"></i><i class="f"></i><u></u>')));
        this.root.append(d);
      }
      d.style.display = '';
      d.style.transform = `translate(${((v.x + 1) / 2) * w}px,${((1 - v.y) / 2) * h}px) translate(-50%,-50%)`;
      (d.firstElementChild as HTMLElement).style.transform = pc(Math.max(0, e.hpLag));
      (d.children[1] as HTMLElement).style.transform = pc(Math.max(0, e.hp / e.maxHp));
      const sum = e.sumT > 0 ? String(Math.round(e.sum)) : '';
      if (d.lastElementChild!.textContent !== sum) d.lastElementChild!.textContent = sum;
      n++;
    }
    for (let i = n; i < this.pool.length; i++) this.pool[i].style.display = 'none';
    let on = false;
    if (p.lock) {
      p.lock.figure.chestPoint(v);
      if ((on = project(v))) this.lockEl.style.transform = `translate(${((v.x + 1) / 2) * w}px,${((1 - v.y) / 2) * h}px) translate(-50%,-50%) rotate(45deg)`;
      this.set('stun', String(p.lock.stunned), () => this.lockEl.classList.toggle('open', p.lock!.stunned));
    }
    this.set('lock', String(on), () => (this.lockEl.style.display = on ? 'block' : 'none'));
  }

  setBoss(name: string | null, frac = 1, lag = 1, poise = 1, sum = 0) {
    this.set('bn', String(name), () => {
      this.boss.classList.toggle('on', name !== null);
      if (name) this.boss.querySelector('.n')!.textContent = name;
    });
    if (name === null) return;
    this.set('ps', poise.toFixed(2), () => ((this.boss.querySelector('.ps i') as HTMLElement).style.transform = `scaleX(${poise.toFixed(2)})`));
    this.set('sum', String(Math.round(sum)), () => (this.boss.querySelector('.sum')!.textContent = sum ? String(Math.round(sum)) : ''));
    (this.boss.querySelector('.f') as HTMLElement).style.transform = `scaleX(${Math.max(0, frac).toFixed(3)})`;
    (this.boss.querySelector('.lag') as HTMLElement).style.transform = `scaleX(${Math.max(0, lag).toFixed(3)})`;
  }

  /** Подсказка действия рядом. hold 0..1 — кольцо для режима камеры */
  setPrompt(text: string | null, hold = 0) {
    this.set('pr', text ? text + keyName('interact') : '', () => {
      this.prompt.classList.toggle('on', !!text);
      if (text) this.prompt.innerHTML = `<b>${keyName('interact')}</b><span>${text}</span><i></i>`;
    });
    this.set('prh', hold.toFixed(2), () => this.prompt.style.setProperty('--hold', hold.toFixed(2)));
  }

  showHint(html: string, sec = 7) {
    this.hint.innerHTML = html;
    this.replay(this.hint, sec);
  }

  toast(html: string, sec = 2.6) {
    this.toastEl.innerHTML = html;
    this.replay(this.toastEl, sec);
  }

  private replay(e: HTMLElement, sec: number) {
    e.style.setProperty('--sec', `${sec}s`);
    e.classList.remove('go');
    void e.offsetWidth;
    e.classList.add('go');
  }

  title(big: string, small: string, kind: 'area' | 'death' | 'win' | 'fire', sec = 4.5) {
    this.banner.className = `sl-banner ${kind}`;
    this.banner.innerHTML = `<div class="big">${big}</div><div class="line"></div><div class="small">${small}</div>`;
    this.replay(this.banner, sec);
  }

  /** Реплики внизу экрана. Листаются сами, клик или «действие» — быстрее */
  async say(lines: SoulsLine[], o: { bark?: boolean } = {}) {
    for (const line of lines) {
      const text = L(line.text), name = L(souls.speakers[line.speaker]);
      this.sub.innerHTML = `${name ? `<b>${name}</b>` : ''}<p></p>`;
      this.sub.className = `sl-sub on ${line.speaker === 'narrator' ? 'narr' : ''} ${o.bark ? 'bark' : ''}`;
      const p = this.sub.querySelector('p')!;
      await new Promise<void>((done) => {
        let i = 0, last = performance.now(), wait = -1, alive = true;
        const end = () => {
          if (!alive) return;
          alive = false;
          this.skipLine = null;
          done();
        };
        const next = () => {
          if (i < text.length) {
            i = text.length;
            p.textContent = text;
          } else end();
        };
        this.skipLine = o.bark ? null : next;
        const onKey = (e: KeyboardEvent) => ['Space', 'Enter', 'KeyE', 'KeyJ', 'Escape'].includes(e.code) && !e.repeat && next();
        const onPad = () => soulsInput.take('interact') && next();
        if (!o.bark) window.addEventListener('keydown', onKey);
        const tick = () => {
          if (!alive) {
            window.removeEventListener('keydown', onKey);
            return;
          }
          const now = performance.now(), dt = Math.min(100, now - last);
          last = now;
          if (!o.bark) onPad();
          if (i < text.length) {
            const was = Math.floor(i);
            i = Math.min(text.length, i + (dt / 1000) * DIALOGUE.charsPerSecond);
            if (Math.floor(i / 3) !== Math.floor(was / 3)) sfx.blip(PITCH[line.speaker] ?? 1);
            p.textContent = text.slice(0, Math.floor(i));
            if (i >= text.length) wait = -1;
          } else {
            if (wait < 0) wait = DIALOGUE.autoAdvanceDelayMs + text.length * DIALOGUE.readMsPerChar;
            wait -= dt;
            if (wait <= 0) end();
          }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    }
    this.sub.classList.remove('on');
  }

  hush() {
    this.sub.classList.remove('on');
    this.skipLine?.();
  }

  dispose() {
    this.root.remove();
  }
}
