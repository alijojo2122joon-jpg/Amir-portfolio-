"""Reproduce the original seamless Econogreen leather material maps.
Dependencies: NumPy, SciPy, Pillow. Run from any directory; generated maps go to media/.
"""
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
from PIL import Image

OUT = Path(__file__).resolve().parents[2] / 'media'
OUT.mkdir(exist_ok=True)
RNG = np.random.default_rng(20270101)
SIZE = 512

def save_gray(values, name):
    image = Image.fromarray(np.dstack([values, values, values]))
    image.save(OUT / name, quality=80, method=6)

def generate_pebbled():
    y, x = np.mgrid[0:SIZE, 0:SIZE]
    step = 11
    seeds = np.array([
        [((i + .12 + .76 * RNG.random()) * step) % SIZE,
         ((j + .12 + .76 * RNG.random()) * step) % SIZE]
        for j in range(int(np.ceil(SIZE / step)))
        for i in range(int(np.ceil(SIZE / step)))
    ])
    distances, _ = cKDTree(seeds, boxsize=SIZE).query(np.c_[x.ravel(), y.ravel()], k=2)
    d1, d2 = (distances[:, i].reshape(SIZE, SIZE) for i in (0, 1))
    seam = np.exp(-((d2 - d1) / 1.95) ** 1.45)
    base = gaussian_filter(RNG.normal(0, 1, (SIZE, SIZE)), 2.1, mode='wrap'); base /= base.std()
    fine = gaussian_filter(RNG.normal(0, 1, (SIZE, SIZE)), .48, mode='wrap'); fine /= fine.std()
    broad = gaussian_filter(RNG.normal(0, 1, (SIZE, SIZE)), 14, mode='wrap'); broad /= broad.std()
    height = gaussian_filter(1.0-seam, .78, mode='wrap') + .16 * base + .10 * fine
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / 2
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) / 2
    normal = np.sqrt(1 + (dx * 2.5)**2 + (dy * 2.5)**2)
    lit = (.76 - .95 * dx - .75 * dy) / normal
    grain = np.clip(73 + 60 * (lit - .65) - 14 * seam + 5 * broad + 3 * fine, 30, 125).astype('uint8')
    save_gray(grain, 'leather-grain.webp')

def generate_ribbed():
    raw = RNG.normal(0, 1, (SIZE, SIZE))
    vertical = gaussian_filter(raw, (12, .3), mode='wrap'); vertical /= vertical.std()
    fine = gaussian_filter(raw, .5, mode='wrap'); fine /= fine.std()
    waves = gaussian_filter(RNG.normal(0,1,(SIZE,SIZE)), (32,2), mode='wrap'); waves /= waves.std()
    grain = np.clip(71 + 9 * vertical + 3 * fine + 3 * waves,35,115).astype('uint8')
    save_gray(grain, 'leather-ribbed.webp')

if __name__ == '__main__':
    generate_pebbled()
    generate_ribbed()
