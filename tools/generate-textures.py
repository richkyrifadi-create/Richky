"""
Generator tekstur prosedural untuk prototype Saturn (Phase 1).

Semua tekstur dibuat dari nol dengan noise + profil warna yang mengikuti
struktur asli Saturnus (pita atmosfer, cincin C/B/A, Cassini Division,
Encke Gap). Karena dibuat sendiri, tidak ada masalah lisensi aset pihak ketiga.

Cara pakai (butuh Python 3 + numpy + Pillow):
    python3 tools/generate-textures.py
Output ditulis ke assets/textures/.
"""
import os
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
OUT = os.path.join(ROOT, "assets", "textures")
rng = np.random.default_rng(1610)  # seed tetap -> hasil selalu sama


def hex_rgb(h):
    h = h.lstrip("#")
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], dtype=np.float64) / 255.0


def noise2d(h, w, gh, gw):
    """Value noise halus, tersambung (wrap) di arah horizontal (longitude)."""
    g = rng.random((gh, gw)).astype(np.float32)
    g = np.concatenate([g, g[:, :3]], axis=1)  # wrap
    img = Image.fromarray(g, mode="F").resize((int(w * (gw + 3) / gw), h), Image.BICUBIC)
    return np.asarray(img)[:, :w].astype(np.float64)


def fbm2d(h, w, base_h, base_w, octaves=5, gain=0.5):
    total = np.zeros((h, w))
    amp, norm = 1.0, 0.0
    gh, gw = base_h, base_w
    for _ in range(octaves):
        total += amp * noise2d(h, w, gh, gw)
        norm += amp
        amp *= gain
        gh, gw = gh * 2, gw * 2
    return total / norm


def noise1d(n, cells):
    g = rng.random(cells + 4).astype(np.float32)[None, :]
    img = Image.fromarray(g, mode="F").resize((int(n * (cells + 4) / cells), 1), Image.BICUBIC)
    return np.asarray(img)[0, :n].astype(np.float64)


def fbm1d(n, cells, octaves=6, gain=0.55):
    total, amp, norm = np.zeros(n), 1.0, 0.0
    for _ in range(octaves):
        total += amp * noise1d(n, cells)
        norm += amp
        amp *= gain
        cells *= 2
    return total / norm


def interp_colors(x, stops):
    """stops: list (posisi, warna_hex). x: array 0..1."""
    pos = np.array([s[0] for s in stops])
    cols = np.array([hex_rgb(s[1]) for s in stops])
    return np.stack([np.interp(x, pos, cols[:, c]) for c in range(3)], axis=-1)


def save_jpg(arr, path, q=88):
    Image.fromarray(np.clip(arr * 255 + 0.5, 0, 255).astype(np.uint8)).save(path, quality=q, optimize=True, progressive=True)


# ---------------------------------------------------------------- SATURN ----
def saturn(W=2048, H=1024):
    v = (np.arange(H) + 0.5) / H              # 0 = kutub utara, 1 = kutub selatan
    # Profil pita berdasarkan lintang (0..1). Equator = 0.5.
    stops = [
        (0.00, "#6f7480"), (0.05, "#7c7d80"), (0.10, "#8f8676"), (0.16, "#a2916f"),
        (0.22, "#b59c6c"), (0.27, "#c9ad7c"), (0.31, "#a98652"), (0.34, "#c9a66d"),
        (0.37, "#9e7748"), (0.40, "#d8bd8c"), (0.43, "#e6d2a6"), (0.47, "#efdfb8"),
        (0.50, "#f1e2bd"), (0.53, "#ead7ae"), (0.56, "#d9bf8e"), (0.59, "#a9844f"),
        (0.62, "#cfae76"), (0.65, "#b08c58"), (0.68, "#c7a572"), (0.72, "#b39a6f"),
        (0.77, "#a69072"), (0.83, "#958777"), (0.89, "#857f7a"), (0.95, "#77777c"),
        (1.00, "#6b6e78"),
    ]
    # Turbulensi: geser lintang sedikit berdasar noise yang memanjang di longitude
    turb = fbm2d(H, W, 24, 6, octaves=5) - 0.5
    lat = v[:, None] + turb * 0.018
    # Pita tipis tambahan (variasi frekuensi tinggi di lintang)
    fine = fbm1d(4096, 90, octaves=5)
    fine_idx = np.clip((lat * 4095).astype(int), 0, 4095)
    base = interp_colors(np.clip(lat, 0, 1), stops)
    base *= (0.90 + 0.20 * fine[fine_idx])[..., None]
    # Garis-garis memanjang (streaks) & bercak halus
    streak = fbm2d(H, W, 160, 12, octaves=4)
    base *= (0.94 + 0.12 * streak)[..., None]
    # Sedikit desaturasi + kontras lembut
    lum = base.mean(axis=-1, keepdims=True)
    base = lum + (base - lum) * 0.92
    save_jpg(base, os.path.join(OUT, "saturn", "saturn-2k.jpg"))
    save_jpg(np.asarray(Image.fromarray((np.clip(base, 0, 1) * 255).astype(np.uint8)).resize((W // 2, H // 2), Image.LANCZOS)) / 255.0,
             os.path.join(OUT, "saturn", "saturn-1k.jpg"))


# ----------------------------------------------------------------- RINGS ----
def rings(N=2048):
    # Radius dalam satuan radius Saturnus (equatorial 60.268 km)
    R_IN, R_OUT = 1.11, 2.33
    r = R_IN + (np.arange(N) + 0.5) / N * (R_OUT - R_IN)
    km = r * 60268.0

    alpha = np.zeros(N)
    # D ring (sangat tipis)
    alpha += np.where((km > 66900) & (km < 74490), 0.04, 0)
    # C ring
    c = (km >= 74658) & (km < 92000)
    alpha += np.where(c, 0.16 + 0.10 * (km - 74658) / (92000 - 74658), 0)
    # B ring (paling padat)
    b = (km >= 92000) & (km < 117580)
    bt = (km - 92000) / (117580 - 92000)
    alpha += np.where(b, 0.62 + 0.33 * np.sin(np.clip(bt, 0, 1) * np.pi * 0.9), 0)
    # Cassini Division
    cd = (km >= 117580) & (km < 122170)
    alpha += np.where(cd, 0.06, 0)
    # A ring
    a = (km >= 122170) & (km < 136775)
    alpha += np.where(a, 0.55, 0)
    # Encke Gap & Keeler Gap
    alpha[(km > 133423) & (km < 133745)] = 0.03
    alpha[(km > 136488) & (km < 136530)] = 0.05
    # F ring
    alpha += 0.45 * np.exp(-((km - 140180) / 260.0) ** 2)

    # Struktur halus (ringlets): noise frekuensi tinggi
    fine = fbm1d(N, 180, octaves=5)
    micro = fbm1d(N, 700, octaves=3)
    alpha *= 0.72 + 0.38 * fine
    alpha *= 0.93 + 0.12 * micro
    # Tepi lembut supaya tidak ada aliasing keras
    alpha = np.convolve(alpha, np.ones(3) / 3, mode="same")
    alpha = np.clip(alpha, 0, 1)

    # Warna per wilayah
    col = np.zeros((N, 3))
    col[:] = hex_rgb("#8a7e6e")
    col[c] = hex_rgb("#8c7f6b")
    col[b] = interp_colors(np.clip(bt[b], 0, 1), [(0, "#c9b391"), (0.5, "#e2cfa8"), (1, "#d6be93")])
    col[cd] = hex_rgb("#5e554a")
    col[a] = interp_colors((km[a] - 122170) / (136775 - 122170), [(0, "#b9a689"), (1, "#a8977f")])
    col *= (0.88 + 0.24 * fine)[:, None]

    rgba = np.concatenate([np.clip(col, 0, 1), alpha[:, None]], axis=1)
    img = np.repeat(rgba[None, :, :], 4, axis=0)
    Image.fromarray((img * 255 + 0.5).astype(np.uint8), mode="RGBA").save(
        os.path.join(OUT, "saturn", "rings.png"), optimize=True)
    return R_IN, R_OUT


# ----------------------------------------------------------------- TITAN ----
def titan(W=1024, H=512):
    v = (np.arange(H) + 0.5) / H
    base = interp_colors(v, [(0, "#6e4a2a"), (0.12, "#8f5f34"), (0.3, "#b27a45"),
                             (0.5, "#bd854c"), (0.7, "#b07743"), (0.9, "#94643a"), (1, "#7d5634")])
    base = np.repeat(base[:, None, :], W, axis=1)
    # Wilayah gelap/terang samar di bawah kabut (dibuat sangat halus)
    blot = fbm2d(H, W, 6, 12, octaves=5)
    base *= (0.86 + 0.24 * blot)[..., None]
    save_jpg(base, os.path.join(OUT, "titan", "titan-1k.jpg"), q=85)


if __name__ == "__main__":
    os.makedirs(os.path.join(OUT, "saturn"), exist_ok=True)
    os.makedirs(os.path.join(OUT, "titan"), exist_ok=True)
    saturn()
    print("rings radius range:", rings())
    titan()
    print("done")
