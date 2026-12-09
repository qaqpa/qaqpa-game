// Подписи на табличках под статуями Зала славы. Это DOM-текст поверх холста,
// поэтому казахские буквы остаются чёткими при любом размере экрана (на холсте 480×270 они бы «плыли»).
import { GAME_W } from '../config';
import { el, escapeHtml } from './dom';

export interface Plaque {
  text: string;
  x: number; // координаты в мире сцены
  y: number;
  kind?: 'name' | 'exit' | 'locked';
}

class HallPlaques {
  private root = el('div', 'hall-plaques');
  private items: { p: Plaque; node: HTMLElement }[] = [];

  mount(parent: HTMLElement) {
    parent.appendChild(this.root);
  }

  set(plaques: Plaque[]) {
    this.root.innerHTML = '';
    this.items = plaques.map((p) => {
      const node = el('div', `hall-plaque ${p.kind ?? 'name'}`, `<span>${escapeHtml(p.text)}</span>`);
      this.root.appendChild(node);
      return { p, node };
    });
    this.root.classList.add('show');
  }

  /** Вызывать каждый кадр: переводит мировые координаты в экранные с учётом камеры */
  update(canvas: HTMLCanvasElement, scrollX: number) {
    const r = canvas.getBoundingClientRect();
    const k = r.width / GAME_W;
    this.root.style.setProperty('--k', String(k));
    // таблички не вылезают за край игрового поля (на широких экранах по бокам пустые поля)
    this.root.style.clipPath = `inset(${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px)`;
    for (const { p, node } of this.items) {
      const x = r.left + (p.x - scrollX) * k, y = r.top + p.y * k;
      node.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
    }
  }

  hide() {
    this.root.classList.remove('show');
  }
}

export const hallPlaques = new HallPlaques();
