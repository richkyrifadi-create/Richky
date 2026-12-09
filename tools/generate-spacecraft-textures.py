"""
Generator tekstur prosedural untuk Titan Exploration Spacecraft (Phase 2).

Menghasilkan peta detail permukaan (bukan foto):
  hull-albedo.png   variasi warna per panel + garis sambungan (grayscale, dikali warna material)
  hull-normal.png   normal map: alur sambungan panel, paku keling, hatch
  hull-rough.png    roughness per panel (tiap panel sedikit beda kilapnya)
  tiles-albedo.png  ubin pelindung panas (thermal protection) di perut
  tiles-normal.png
  foil-normal.png   kerutan foil emas (multi-layer insulation)
  bell-normal.png   kanal pendingin di dalam nozzle mesin

Cara pakai:  python3 tools/generate-spacecraft-textures.py
"""
import os
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
OUT = os.path.join(ROOT, "assets", "textures", "spacecraft")
rng = np.random.default_rng(2049)


def blur(a, r):
    """Gaussian blur separable, tersambung di tepi (tileable)."""
    k = int(max(1, round(r * 3)))
    x = np.arange(-k, k + 1)
    w = np.exp(-(x * x) / (2 * r * r))
    w /= w.sum()
    out = sum(wi * np.roll(a, i, axis=1) for i, wi in zip(x, w))
    return sum(wi * np.roll(out, i, axis=0) for i, wi in zip(x, w))


def noise(h, w, cells):
    g = rng.random((cells, cells)).astype(np.float32)
    g = np.tile(g, (2, 2))  # tileable
    img = Image.fromarray(g, mode="F").resize((w * 2, h * 2), Image.BICUBIC)
    a = np.asarray(img).astype(np.float64)
    return a[h // 2:h // 2 + h, w // 2:w // 2 + w]


def height_to_normal(hgt, strength):
    gx = (np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)) * 0.5
    gy = (np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)) * 0.5
    nx, ny, nz = -gx * strength, gy * strength, np.ones_like(hgt)
    l = np.sqrt(nx * nx + ny * ny + nz * nz)
    n = np.stack([nx / l, ny / l, nz / l], -1)
    return ((n * 0.5 + 0.5) * 255 + 0.5).astype(np.uint8)


# Phase 5: tekstur besar disimpan sebagai JPG (jauh lebih kecil, kualitas tetap)
JPG = {"hull-albedo.png", "hull-rough.png", "tiles-albedo.png", "foil-normal.png"}


def _save(img, name):
    if name in JPG:
        img.save(os.path.join(OUT, name.replace(".png", ".jpg")), quality=88, optimize=True)
    else:
        img.save(os.path.join(OUT, name), optimize=True)


def save_gray(a, name):
    _save(Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8), mode="L"), name)


def save_rgb(a, name):
    _save(Image.fromarray(a, mode="RGB"), name)


def panel_layout(S, cols, rows):
    """Bagi tekstur jadi panel berukuran acak (baris dengan potongan kolom acak)."""
    ids = np.zeros((S, S), dtype=np.int32)
    seams = np.zeros((S, S))
    row_edges = np.linspace(0, S, rows + 1).astype(int)
    pid = 0
    for r in range(rows):
        y0, y1 = row_edges[r], row_edges[r + 1]
        # potong baris ini menjadi kolom dengan lebar bervariasi
        cuts = np.sort(rng.choice(np.arange(1, cols * 2), cols - 1, replace=False)) * S // (cols * 2)
        xs = [0, *cuts.tolist(), S]
        for c in range(len(xs) - 1):
            ids[y0:y1, xs[c]:xs[c + 1]] = pid
            pid += 1
        seams[y0:y0 + 2, :] = 1
        for x in xs[:-1]:
            seams[y0:y1, x:x + 2] = 1
    return ids, seams, pid, row_edges


def hull(S=1024):
    ids, seams, n, row_edges = panel_layout(S, 6, 8)
    tint = rng.normal(0, 1, n)
    rough = rng.normal(0, 1, n)
    h = 1.0 - blur(seams, 1.0) * 0.9
    # paku keling di sepanjang sambungan horizontal
    yy, xx = np.mgrid[0:S, 0:S]
    rivet = np.zeros((S, S))
    for y in row_edges[:-1]:
        for x in range(8, S, 16):
            yr = (y + 7) % S
            rivet[max(yr - 2, 0):yr + 2, max(x - 2, 0):x + 2] = 1
    h += blur(rivet, 0.8) * 0.35
    # beberapa hatch akses (persegi dengan alur)
    hatch = np.zeros((S, S))
    for _ in range(2):
        x0, y0 = rng.integers(40, S - 140, 2)
        w, hh = rng.integers(50, 110, 2)
        hatch[y0:y0 + hh, x0:x0 + 2] = hatch[y0:y0 + hh, x0 + w:x0 + w + 2] = 1
        hatch[y0:y0 + 2, x0:x0 + w] = hatch[y0 + hh:y0 + hh + 2, x0:x0 + w + 2] = 1
    h -= blur(hatch, 0.8) * 0.6
    grime = noise(S, S, 16) * 0.6 + noise(S, S, 64) * 0.4

    albedo = 0.88 + 0.014 * tint[ids] + 0.035 * (grime - 0.5)
    albedo *= 1.0 - blur(seams + hatch, 1.2) * 0.32
    save_gray(albedo, "hull-albedo.png")
    save_rgb(height_to_normal(h, 5.0), "hull-normal.png")
    save_gray(0.52 + 0.06 * rough[ids] + 0.10 * (grime - 0.5), "hull-rough.png")


def tiles(S=512):
    n = 16
    t = S // n
    yy, xx = np.mgrid[0:S, 0:S]
    off = ((yy // t) % 2) * (t // 2)          # pola ubin selang-seling
    tx, ty = (xx + off) // t, yy // t
    tid = (ty * 97 + tx * 13) % 211
    tint = rng.normal(0, 1, 211)
    edge = (((xx + off) % t) < 2) | ((yy % t) < 2)
    h = 1.0 - blur(edge.astype(float), 0.9)
    g = noise(S, S, 32)
    albedo = 0.55 + 0.07 * tint[tid] + 0.12 * (g - 0.5)
    albedo *= 1.0 - blur(edge.astype(float), 1.0) * 0.6
    save_gray(albedo, "tiles-albedo.png")
    save_rgb(height_to_normal(h + 0.08 * g, 4.0), "tiles-normal.png")


def foil(S=256):
    h = noise(S, S, 24) * 0.5 + noise(S, S, 60) * 0.35 + noise(S, S, 120) * 0.15
    h = np.abs(np.sin(h * 14.0))  # lipatan tajam
    save_rgb(height_to_normal(h, 3.0), "foil-normal.png")


def bell(S=512):
    xx = np.arange(S)[None, :].repeat(S, 0)
    h = 0.5 + 0.5 * np.cos(xx / S * np.pi * 2 * 96)   # 96 kanal pendingin
    save_rgb(height_to_normal(h, 2.0), "bell-normal.png")


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    hull(); tiles(); foil(); bell()
    print("done")
