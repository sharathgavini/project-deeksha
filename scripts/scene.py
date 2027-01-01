"""Draws the two pictures behind the app. Needs numpy and Pillow, which the app
itself never uses. Run from the repository: python3 scripts/scene.py"""

import numpy as np
from PIL import Image, ImageFilter

W, H = 1920, 1200
HORIZON = 0.64
rng = np.random.default_rng(2027)


def noise(w, h, cells_x, cells_y):
    """Smooth noise between 0 and 1."""
    grid = rng.random((cells_y + 3, cells_x + 3)).astype(np.float32)
    small = Image.fromarray((grid * 255).astype(np.uint8))
    sx, sy = w / cells_x, h / cells_y
    big = small.resize((int(w + 3 * sx), int(h + 3 * sy)), Image.BICUBIC)
    return np.asarray(big, np.float32)[int(sy) : int(sy) + h, int(sx) : int(sx) + w] / 255


def fbm(w, h, cx, cy, octaves=6, fall=0.52):
    total, weight, out = 0.0, 1.0, np.zeros((h, w), np.float32)
    for o in range(octaves):
        out += weight * noise(w, h, min(cx * 2**o, w // 2), min(cy * 2**o, h // 2))
        total += weight
        weight *= fall
    return out / total


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def ramp(t, stops):
    at = [s[0] for s in stops]
    return np.stack([np.interp(t, at, [s[1][c] for s in stops]) for c in range(3)], -1)


def draw(sky, cloud, lit, glow, sea, rock, sun_x, sun_y, dark):
    global rng
    rng = np.random.default_rng(2027)
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    u, v = x / W, y / H
    aspect = W / H
    d = np.hypot((u - sun_x) * aspect, (v - sun_y) * 1.25)
    img = ramp(v / HORIZON, sky)
    near = np.exp(-((d / 0.42) ** 1.25))
    # Clouds lie flatter and closer together toward the horizon.
    bank = fbm(W, H, 4, 11, 7)
    wisps = fbm(W, H, 7, 34, 6)
    cover = smooth(0.43, 0.68, 0.64 * bank + 0.36 * wisps)
    cover *= smooth(HORIZON, HORIZON - 0.16, v) * 0.85
    edge = np.clip(cover * (1 - cover) * 4, 0, 1) * (0.25 + 0.75 * near)
    shade = np.array(cloud) * (1 - near[..., None] * 0.35) + np.array(lit) * near[..., None] * 0.35
    img = img * (1 - cover[..., None] * 0.8) + shade * cover[..., None] * 0.8
    img += edge[..., None] * np.array(lit) * (0.3 if dark else 0.06)
    img += near[..., None] * np.array(glow) * 0.62
    img += np.exp(-((d / 0.055) ** 2))[..., None] * np.array([1.0, 0.9, 0.68]) * (0.75 if dark else 0.3)

    # Far headland.
    line = HORIZON - 0.012 - 0.07 * smooth(0.56, 1.0, u) * (0.75 + 0.5 * noise(W, H, 9, 1))
    land = smooth(-0.0015, 0.0015, v - line) * (v < HORIZON + 0.002)
    haze = np.array(rock) * 0.55 + np.array(sea[0][1]) * 0.45
    img = img * (1 - land[..., None]) + haze * land[..., None]

    # Sea, with waves that grow toward the viewer.
    depth = np.clip((v - HORIZON) / (1 - HORIZON), 0, 1)
    water = ramp(depth, sea)
    rows = np.clip((np.log1p(depth * 14) / np.log(15) * (H - 1)), 0, H - 1).astype(int)
    cols = np.clip(((u - 0.5) / (0.35 + depth * 1.3) * 0.62 + 0.5) * (W - 1), 0, W - 1).astype(int)
    swell = fbm(W, H, 20, 62, 5, 0.62)[rows, cols]
    path = np.exp(-(((u - sun_x) * aspect / (0.10 + depth * 0.42)) ** 2))
    glint = smooth(0.5, 0.7, swell) * (0.18 + 1.0 * path) * (1 - 0.5 * depth)
    water += glint[..., None] * np.array(glow) * 1.05
    water *= 0.82 + 0.36 * swell[..., None]
    img = np.where((v >= HORIZON)[..., None], water, img)

    # Rocks in front.
    ridge = fbm(W, H, 9, 1, 7, 0.55)[H // 2]
    rise = 0.9 - 0.17 * smooth(0.35, 1.0, u[0]) - 0.07 * smooth(0.3, 0.0, u[0])
    top = rise - (ridge - 0.5) * 0.26
    mask = smooth(-0.001, 0.0025, v - top[None, :])
    grain = fbm(W, H, 26, 18, 6, 0.6)
    below = v - top[None, :]
    rim = np.exp(-np.clip(below, 0, 1) / 0.012) * smooth(0.45, 0.62, grain)
    stone = np.array(rock) * (0.45 + 1.1 * grain[..., None] if dark else 0.9 + 0.2 * grain[..., None])
    stone += rim[..., None] * np.array(glow) * (0.1 + 0.55 * np.exp(-(((u - sun_x) / 0.3) ** 2)))[..., None]
    foam = np.exp(-((below + 0.007) / 0.006) ** 2) * smooth(0.5, 0.75, grain) * 0.3
    img = img * (1 - mask[..., None]) + stone * mask[..., None]
    img += foam[..., None] * (np.array(glow) * 0.5 + 0.3) * (1 - mask[..., None])

    if dark:
        # Keeps the sun amber. Clipped to yellow it turns green behind dark glass.
        red = np.minimum(img[..., 0], 1)
        core = np.exp(-((d / 0.06) ** 2))
        img[..., 1] = np.minimum(img[..., 1], red * (0.64 + 0.05 * core))
        img[..., 2] = np.minimum(img[..., 2], red * (0.33 + 0.04 * core) + 0.05)
        img *= (1 - 0.3 * smooth(0.45, 1.1, np.hypot((u - 0.42) * 1.1, v - 0.5)))[..., None]
    # Fine grain, so that wide gradients show no bands.
    img += (rng.random((H, W, 1)) - 0.5) * 0.014
    out = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8))
    return out.filter(ImageFilter.GaussianBlur(0.7))


evening = draw(
    sky=[(0, (0.13, 0.15, 0.21)), (0.35, (0.27, 0.24, 0.27)), (0.7, (0.58, 0.37, 0.24)), (1, (0.83, 0.49, 0.21))],
    cloud=(0.17, 0.15, 0.19), lit=(0.95, 0.56, 0.28), glow=(0.95, 0.52, 0.18),
    sea=[(0, (0.42, 0.26, 0.17)), (0.35, (0.19, 0.14, 0.14)), (1, (0.06, 0.065, 0.09))],
    rock=(0.05, 0.045, 0.055), sun_x=0.27, sun_y=0.5, dark=True,
)
morning = draw(
    sky=[(0, (0.56, 0.68, 0.84)), (0.45, (0.7, 0.77, 0.87)), (0.8, (0.87, 0.81, 0.79)), (1, (0.93, 0.79, 0.69))],
    cloud=(0.8, 0.83, 0.9), lit=(0.97, 0.9, 0.86), glow=(0.2, 0.11, 0.05),
    sea=[(0, (0.8, 0.8, 0.83)), (0.4, (0.64, 0.72, 0.8)), (1, (0.5, 0.61, 0.71))],
    rock=(0.42, 0.47, 0.56), sun_x=0.27, sun_y=0.5, dark=False,
)
evening.save("web/scene/evening.webp", quality=74, method=6)
morning.save("web/scene/morning.webp", quality=70, method=6)
