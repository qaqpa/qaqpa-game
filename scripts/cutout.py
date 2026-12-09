"""Срез фона с артов команды и перевод в лёгкие PNG для игры.

Запуск (из корня проекта):  python scripts/cutout.py
Нужны: pip install pillow numpy   (для портретов ещё: pip install "rembg[cpu]")

Статуи: фон — синие полосы на чёрном, срезается цветовым ключом (заливка от краёв).
Портреты: фон срезает нейросеть rembg (локально, ничего не отправляется в интернет,
кроме однократной загрузки модели).
"""
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "docs" / "examples for characters"
OUT_STATUES = ROOT / "public" / "assets" / "statues"
OUT_PORTRAITS = ROOT / "public" / "assets" / "portraits"

# (файл, id, доля высоты снизу, которую срезаем: плашка с именем — подпись даёт игра на 3 языках)
STATUES = [
    ("итог примера Абылай хан.jpg", "abylai", 0.085),
    ("ЖангирХанСтатуя.webp", "zhangir", 0.0),
    ("Алихан бокейханов Статуя.webp", "bokeikhan", 0.075),
]
PORTRAITS = [
    ("Абыйхан пример для кат сцен.webp", "abylai"),
    ("Жангирхан пример для кат сцены.webp", "zhangir"),
    ("Алихан бокейханов пример для кат сцены.webp", "bokeikhan"),
]

STATUE_H = 128  # высота статуи в пикселях игры (холст 480×270)
PORTRAIT_H = 480


def flood_background(rgb: np.ndarray) -> np.ndarray:
    """Маска фона: заливка от краёв по синим и почти чёрным пикселям."""
    r, g, b = (rgb[..., i].astype(int) for i in range(3))
    lum = (r * 3 + g * 6 + b) / 10
    bgish = ((b > r + 35) & (b > g + 25)) | (lum < 22)
    h, w = bgish.shape
    seen = np.zeros_like(bgish)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if bgish[y, x]:
                seen[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if bgish[y, x] and not seen[y, x]:
                seen[y, x] = True
                q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and bgish[ny, nx] and not seen[ny, nx]:
                seen[ny, nx] = True
                q.append((ny, nx))
    return seen


def largest_component(mask: np.ndarray) -> np.ndarray:
    """Оставить только самый большой связный кусок (убирает обрывки полос фона)."""
    h, w = mask.shape
    label = np.zeros((h, w), dtype=np.int32)
    best, best_n, cur = 0, 0, 0
    for sy, sx in zip(*np.nonzero(mask)):
        if label[sy, sx]:
            continue
        cur += 1
        n, q = 0, deque([(sy, sx)])
        label[sy, sx] = cur
        while q:
            y, x = q.popleft()
            n += 1
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                ny, nx = y + dy, x + dx
                if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not label[ny, nx]:
                    label[ny, nx] = cur
                    q.append((ny, nx))
        if n > best_n:
            best, best_n = cur, n
    return label == best


def downscale(rgb: np.ndarray, fg: np.ndarray, out_h: int) -> Image.Image:
    """Уменьшение блоками: цвет = среднее по пикселям фигуры, альфа — если фигуры в блоке больше половины."""
    h, w = fg.shape
    k = h / out_h
    out_w = max(1, round(w / k))
    res = np.zeros((out_h, out_w, 4), dtype=np.uint8)
    for oy in range(out_h):
        y0, y1 = int(oy * k), max(int(oy * k) + 1, int((oy + 1) * k))
        for ox in range(out_w):
            x0, x1 = int(ox * k), max(int(ox * k) + 1, int((ox + 1) * k))
            m = fg[y0:y1, x0:x1]
            if m.mean() < 0.5:
                continue
            block = rgb[y0:y1, x0:x1][m]
            res[oy, ox, :3] = np.median(block, axis=0)
            res[oy, ox, 3] = 255
    return Image.fromarray(res, "RGBA")


def add_outline(img: Image.Image, color=(16, 16, 22)) -> Image.Image:
    a = np.array(img)
    solid = a[..., 3] > 0
    grow = solid.copy()
    grow[1:] |= solid[:-1]
    grow[:-1] |= solid[1:]
    grow[:, 1:] |= solid[:, :-1]
    grow[:, :-1] |= solid[:, 1:]
    edge = grow & ~solid
    a[edge, :3] = color
    a[edge, 3] = 255
    return Image.fromarray(a, "RGBA")


def crop_to_alpha(rgba: np.ndarray, pad=0) -> np.ndarray:
    ys, xs = np.nonzero(rgba[..., 3] > 0)
    return rgba[max(0, ys.min() - pad): ys.max() + 1 + pad, max(0, xs.min() - pad): xs.max() + 1 + pad]


def save_png(img: Image.Image, path: Path, colors=64):
    path.parent.mkdir(parents=True, exist_ok=True)
    # палитра с прозрачностью — файл в разы легче
    q = img.quantize(colors=colors, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    q.save(path, optimize=True)
    print(f"  {path.relative_to(ROOT)}  {img.size[0]}×{img.size[1]}  {path.stat().st_size // 1024} КБ")


def do_statues():
    print("Статуи:")
    for file, sid, cut in STATUES:
        rgb = np.array(Image.open(SRC / file).convert("RGB"))
        fg = ~flood_background(rgb)
        # связность ищем по «раздутой» маске: голова и посох отделены от тела тёмной обводкой
        fat = fg.copy()
        for _ in range(6):
            g = fat.copy()
            g[1:] |= fat[:-1]; g[:-1] |= fat[1:]; g[:, 1:] |= fat[:, :-1]; g[:, :-1] |= fat[:, 1:]
            fat = g
        fg &= largest_component(fat)
        ys, xs = np.nonzero(fg)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        y1 = int(y1 - (y1 - y0) * cut)
        fg2 = fg[y0:y1, x0:x1]
        ys2, xs2 = np.nonzero(fg2)
        img = downscale(rgb[y0:y1, x0:x1], fg2, STATUE_H - 2)
        a = np.array(img)
        a[~largest_component(a[..., 3] > 0), 3] = 0  # убрать мелкие обрывки полос возле постамента
        img = add_outline(Image.fromarray(crop_to_alpha(a, pad=1), "RGBA"))
        save_png(img, OUT_STATUES / f"{sid}.png", colors=48)


def key_teal(rgb: np.ndarray) -> np.ndarray:
    """Срез бирюзово-синего фона заливкой от краёв (портрет Абылая)."""
    r, g, b = (rgb[..., i].astype(int) for i in range(3))
    lum = (r * 3 + g * 6 + b) / 10
    bgish = (((g > r + 6) | (b > r + 6)) & (lum < 150)) | (lum < 26)
    h, w = bgish.shape
    seen = np.zeros_like(bgish)
    q = deque((y, x) for x in range(w) for y in (0,) if bgish[y, x])
    q.extend((y, x) for y in range(h) for x in (0, w - 1) if bgish[y, x])
    for y, x in q:
        seen[y, x] = True
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and bgish[ny, nx] and not seen[ny, nx]:
                seen[ny, nx] = True
                q.append((ny, nx))
    fg = largest_component(~seen)
    out = np.dstack([rgb, np.where(fg, 255, 0).astype(np.uint8)])
    return out


def do_portraits():
    try:
        from rembg import new_session, remove
    except ImportError:
        print('Портреты пропущены: нет rembg (pip install "rembg[cpu]")')
        return
    print("Портреты:")
    session = new_session("isnet-general-use")
    for file, pid in PORTRAITS:
        src = Image.open(SRC / file).convert("RGB")
        if pid == "abylai":
            # бирюзовый фон с фактурой: надёжнее срезать по цвету (красный халат и золотой мех на него не похожи)
            cut = key_teal(np.array(src))
        else:
            cut = np.array(remove(src, session=session, post_process_mask=True).convert("RGBA"))
        cut[..., 3] = np.where(cut[..., 3] > 128, 255, 0).astype(np.uint8)  # без полупрозрачной каймы
        if pid == "bokeikhan":
            cut = cut[: int(cut.shape[0] * 0.925)]  # подпись внизу справа — отрезаем (низ всё равно под окном диалога)
        cut = crop_to_alpha(cut)
        img = Image.fromarray(cut, "RGBA")
        k = PORTRAIT_H / img.height
        img = img.resize((round(img.width * k), PORTRAIT_H), Image.Resampling.BOX)
        a = np.array(img)
        a[..., 3] = np.where(a[..., 3] > 128, 255, 0).astype(np.uint8)
        save_png(Image.fromarray(a, "RGBA"), OUT_PORTRAITS / f"{pid}.png", colors=128)


if __name__ == "__main__":
    do_statues()
    do_portraits()
