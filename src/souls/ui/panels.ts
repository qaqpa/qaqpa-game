// Окна 3D-режима: вопрос с 4 вариантами по углам, костёр, страницы шежіре, пауза. Все кнопки — с выбором задержкой взгляда.
import { SOULS } from '../../config';
import { countries, countryOf, homeOf, MAIN, poolFor, souls, soulsQuestion } from '../../content/souls';
import { L, t } from '../../i18n';
import { recordMistake, settings, saveSettings } from '../../save/state';
import { resetSave, save, store } from '../../save/souls';
import { button, el } from '../../ui/dom';
import { setPointerUI } from '../../ui/dwell';
import { sfx } from '../../audio/sfx';
import { setMusic } from '../../audio/music';
import type { QualityId } from '../engine/quality';
import { keyName } from './hud';

export type Stat = 'hp' | 'stamina' | 'damage';

export const levelNo = () => 1 + save.stats.hp + save.stats.stamina + save.stats.damage;
export const levelCost = () => Math.round(SOULS.level.baseCost * Math.pow(SOULS.level.costGrowth, levelNo() - 1));

export class Panels {
  private host = el('div', 'sl-panels');
  private onKey: ((e: KeyboardEvent) => void) | null = null;
  onQuality: (q: 'auto' | QualityId) => void = () => undefined;

  constructor(parent: HTMLElement) {
    parent.append(this.host);
    window.addEventListener('keydown', this.key);
  }

  private key = (e: KeyboardEvent) => this.onKey?.(e);

  get open() {
    return this.host.childElementCount > 0;
  }

  private show(cls: string, onKey: ((e: KeyboardEvent) => void) | null = null) {
    const p = el('div', `sl-panel ${cls}`);
    this.host.replaceChildren(p);
    this.onKey = onKey;
    setPointerUI(true);
    // первая кнопка в фокусе — удобно с клавиатуры и геймпада
    // (в вопросе не выделяем ничего: подсветка выглядела бы подсказкой)
    if (cls !== 'quiz') requestAnimationFrame(() => p.querySelector<HTMLElement>('button')?.focus({ preventScroll: true }));
    return p;
  }

  close() {
    this.host.replaceChildren();
    this.onKey = null;
    setPointerUI(false);
  }

  /** Вопрос, который задавали реже всего */
  pick(pool: string[], not: string[] = []): string {
    const list = pool.filter((q) => !not.includes(q));
    const min = Math.min(...list.map((q) => save.asked[q] ?? 0));
    const c = list.filter((q) => (save.asked[q] ?? 0) === min);
    return c[Math.floor(Math.random() * c.length)];
  }

  /** Задать вопрос и дождаться верного ответа. true — ответили с первой попытки */
  async ask(id: string, chapter: string, head = ''): Promise<boolean> {
    const q = soulsQuestion(id)!;
    save.asked[id] = (save.asked[id] ?? 0) + 1;
    store();
    for (let first = true; ; first = false) {
      const order = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
      const right = await new Promise<boolean>((done) => {
        let locked = false;
        const choose = (slot: number) => {
          if (locked) return;
          locked = true;
          const ok = order[slot] === q.correct;
          btns[slot].classList.add(ok ? 'right' : 'wrong');
          btns.forEach((b, i) => {
            b.disabled = true;
            if (ok && i !== slot) b.classList.add('dim');
          });
          if (ok) sfx.correct();
          else sfx.wrong();
          setTimeout(() => done(ok), ok ? 750 : 650);
        };
        const p = this.show('quiz', (e) => {
          const n = Number(e.key) - 1;
          if (n >= 0 && n < 4) choose(n);
        });
        const mid = el('div', 'q', `<small>${head || L(q.entTopic)}</small><p>${L(q.prompt)}</p>`);
        const btns = order.map((o, i) => {
          const b = button(`<em>${i + 1}</em>${L(q.options[o])}`, () => choose(i), `btn sl-opt o${i}`);
          return b;
        });
        p.append(mid, ...btns);
      });
      if (!right) recordMistake(chapter, id);
      if (right && !first) return false;
      // короткое объяснение: после ошибки — обязательно, после верного ответа — факт
      await new Promise<void>((done) => {
        const p = this.show('explain');
        p.append(el('div', 'q', `<small class="${right ? 'ok' : 'no'}">${t(right ? 'souls_q_right' : 'souls_q_wrong')}</small><h3>${L(q.fact)}</h3><p>${L(q.explanation)}</p><cite>${t('souls_source')}: ${q.source.replace(/ — TODO.*/, '')}</cite>`), button(t(right ? 'souls_q_next' : 'souls_q_again'), () => done(), 'btn btn-primary'));
      });
      if (right) return true;
    }
  }

  /** Выбор главы страны: три главы и «назад» — четыре крупных варианта по углам */
  country(id: string): Promise<string | null> {
    const c = countries.find((x) => x.id === id)!;
    return new Promise((done) => {
      const ids = Object.keys(c.chapters);
      const p = this.show('quiz chapters', (e) => {
        const n = Number(e.key) - 1;
        if (ids[n]) done(ids[n]);
        else if (n === 3 || e.code === 'Escape') done(null);
      });
      const label = (x: string) => {
        const ch = c.chapters[x];
        return `<b>${save.done.includes(x) ? '✓ ' : ''}${L(ch.title)}</b><small>${ch.year} · ${L(ch.place)}</small>`;
      };
      p.append(el('div', 'q', `<small>${t('souls_country')}</small><h2>${L(c.name)}</h2><p>${L(c.blurb)}</p>`), ...ids.map((x, i) => button(label(x), () => (sfx.ui(), done(x)), `btn sl-opt o${i}`)), button(`← ${t('back')}`, () => (sfx.ui(), done(null)), 'btn sl-opt o3'));
    });
  }

  /** Костёр: укрепить Рух, читать страницы, уйти */
  rest(o: { level: string; onLevel: () => void }): Promise<'go' | 'home' | 'quit' | 'reset'> {
    return new Promise((done) => {
      const main = () => {
        const p = this.show('rest');
        const lvl = el('div', 'sl-card', `<h2>${t('souls_rest_title')}</h2><div class="row"><span>${t('souls_level')}</span><b>${levelNo()}</b></div><div class="row"><span>${t('souls_ruh')}</span><b>${save.ruh}</b></div>`);
        const b = el('div', 'sl-btns');
        b.append(button(t('souls_rest_level'), () => (sfx.ui(), level()), 'btn'), button(`${t('souls_rest_pages')} · ${save.pages.length}`, () => (sfx.ui(), this.shelf(o.level, main)), 'btn'));
        if (o.level !== 'hub') b.append(button(t(homeOf(o.level) === 'world' ? 'souls_rest_world' : 'souls_rest_home'), () => (sfx.ui(), done('home')), 'btn'));
        // пауза доступна и отсюда: в режиме камеры клавиши Esc нет
        b.append(button(t('souls_pause'), async () => {
          sfx.ui();
          const r = await this.pause({ level: o.level });
          if (r === 'resume') main();
          else done(r);
        }, 'btn'));
        b.append(button(t('souls_rest_go'), () => (sfx.ui(), done('go')), 'btn btn-primary'));
        p.append(lvl, b);
      };
      const level = (note = '') => {
        const p = this.show('rest level'), cost = levelCost(), can = save.ruh >= cost;
        p.append(el('div', 'sl-card', `<h2>${t('souls_rest_level')}</h2><p>${t('souls_lvl_hint')}</p><div class="row"><span>${t('souls_cost')}</span><b>${cost}</b></div><div class="row"><span>${t('souls_ruh')}</span><b>${save.ruh}</b></div>${note ? `<div class="note">${note}</div>` : can ? '' : `<div class="note no">${t('souls_poor')}</div>`}`));
        const b = el('div', 'sl-btns');
        (['hp', 'stamina', 'damage'] as Stat[]).forEach((s) => {
          const x = button(`${t(`souls_st_${s}`)} <b>${save.stats[s]} → ${save.stats[s] + 1}</b>`, async () => {
            sfx.ui();
            const first = await this.ask(this.pick(poolFor(o.level)), 'souls', t('souls_rest_level'));
            save.ruh -= first ? Math.ceil(cost / 2) : cost;
            save.stats[s]++;
            store();
            o.onLevel();
            sfx.gate();
            level(first ? t('souls_half_back') : '');
          }, 'btn');
          x.disabled = !can;
          b.append(x);
        });
        b.append(button(`← ${t('back')}`, () => (sfx.ui(), main()), 'btn btn-primary'));
        p.append(b);
      };
      main();
    });
  }

  page(id: string): Promise<void> {
    return new Promise((done) => {
      const pg = Object.values(souls.chapters).map((c) => c.pages[id]).find(Boolean)!;
      const p = this.show('page', (e) => ['KeyE', 'Escape'].includes(e.code) && done());
      p.append(el('div', 'sl-scroll', `<h2>${L(pg.title)}</h2><p>${L(pg.text)}</p><cite>${t('souls_source')}: ${pg.source.replace(/ — TODO.*/, '')}<br>${pg.verified ? '' : t('souls_unverified')}</cite>`), button(t('souls_q_next'), () => done(), 'btn btn-primary'));
    });
  }

  /** Список крупных кнопок в две колонки и «назад» */
  private list(head: string, items: { text: string; off?: boolean; go: () => void }[], back: () => void) {
    const p = this.show('rest pages'), grid = el('div', 'sl-pages', `<h3>${head}</h3>`);
    for (const i of items) {
      const b = button(i.text, () => (sfx.ui(), i.go()), 'btn');
      b.disabled = !!i.off;
      grid.append(b);
    }
    p.append(grid, button(`← ${t('back')}`, () => (sfx.ui(), back()), 'btn btn-primary'));
  }

  /** Полка со страницами: (страна →) глава → страница. Каждый шаг помещается на экран — удобно выбирать взглядом */
  private shelf(level: string, back: () => void) {
    const has = (ch: string) => Object.keys(souls.chapters[ch].pages).filter((x) => save.pages.includes(x)).length;
    const chapters = (ids: string[], head: string, up: () => void) => {
      const again = () => chapters(ids, head, up);
      this.list(head, ids.map((c) => ({ text: `${L(souls.chapters[c].title)} · ${has(c)} / ${Object.keys(souls.chapters[c].pages).length}`, off: !has(c), go: () => pages(c, again) })), up);
    };
    const pages = (c: string, up: () => void) =>
      this.list(`${L(souls.chapters[c].title)} · ${souls.chapters[c].year}`, Object.entries(souls.chapters[c].pages).map(([id, pg]) => ({ text: save.pages.includes(id) ? L(pg.title) : '· · ·', off: !save.pages.includes(id), go: () => void this.page(id).then(() => pages(c, up)) })), up);
    const of = (id: string, up: () => void) => {
      const c = countries.find((x) => x.id === id)!;
      chapters(Object.keys(c.chapters), L(c.name), up);
    };
    const own = countryOf(level);
    if (own) of(own.id, back);
    else if (level === 'world') {
      const all = () => this.list(t('souls_rest_pages'), countries.map((c) => ({ text: L(c.name), go: () => of(c.id, all) })), back);
      all();
    } else chapters(MAIN, t('souls_rest_pages'), back);
  }

  pause(o: { level: string }): Promise<'resume' | 'home' | 'quit' | 'reset'> {
    return new Promise((done) => {
      const draw = () => {
        const p = this.show('pause', (e) => {
          if (e.code === 'Escape' && !e.repeat) done('resume');
        });
        const left = el('div', 'sl-btns');
        left.append(button(t('souls_resume'), () => done('resume'), 'btn btn-primary'));
        if (o.level !== 'hub') left.append(button(t(homeOf(o.level) === 'world' ? 'souls_rest_world' : 'souls_rest_home'), () => done('home'), 'btn'));
        left.append(button(t('souls_quit'), () => done('quit'), 'btn'));
        const row = (label: string, opts: [string, boolean, () => void][]) => {
          const r = el('div', 'sl-set', `<span>${label}</span>`), g = el('div', 'g');
          opts.forEach(([txt, sel, fn]) => g.append(button(txt, () => (sfx.ui(), fn(), draw()), `btn btn-opt${sel ? ' selected' : ''}`)));
          r.append(g);
          return r;
        };
        const right = el('div', 'sl-card');
        right.append(
          row(t('souls_quality'), (['auto', 'low', 'mid', 'high'] as const).map((q) => [t(`souls_q_${q}`), save.quality === q, () => {
            save.quality = q;
            store();
            this.onQuality(q);
          }])),
          row(t('speed'), [0.5, 0.75, 1].map((s) => [`${s * 100}%`, settings.speed === s, () => saveSettings({ speed: s })])),
          row(t('music'), [true, false].map((m) => [t(m ? 'on' : 'off'), settings.music === m, () => {
            saveSettings({ music: m });
            setMusic(m ? 'calm' : 'off');
          }])),
        );
        const keys = (['move', 'look', 'light', 'heavy', 'roll', 'sprint', 'block', 'parry', 'art', 'heal', 'lock', 'interact'] as const).map((k) => `<div><b>${keyName(k)}</b>${t(`souls_c_${k === 'interact' ? 'act' : k}`)}</div>`).join('');
        right.append(el('div', 'sl-keys', settings.control === 'keyboard' ? keys : `<p>${t('souls_face_help')}</p>`));
        let sure = false;
        const reset = button(t('souls_reset'), () => {
          if (!sure) {
            sure = true;
            reset.querySelector('.btn-label')!.textContent = t('souls_reset_sure');
            return;
          }
          resetSave();
          done('reset');
        }, 'btn btn-opt danger');
        right.append(reset);
        p.append(el('h2', '', t('souls_pause')), left, right);
      };
      draw();
    });
  }

  dispose() {
    window.removeEventListener('keydown', this.key);
    this.close();
    this.host.remove();
  }
}
