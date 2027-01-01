"""Draws the pictures behind the app. Needs numpy and Pillow, which the app
itself never uses. Run from the repository: python3 scripts/scene.py"""

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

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


def pines(seed, size, x):
    """Height of a row of firs at each column."""
    r = np.random.default_rng(seed)
    out = np.zeros(W, np.float32)
    at = -size
    while at < W + size:
        tall = size * r.uniform(0.55, 1.25)
        wide = tall * r.uniform(0.17, 0.25)
        away = np.abs(x - at)
        # Branches step out on the way down.
        down = np.clip(away / wide, 0, 1)
        step = 0.1 * np.abs(((down * 6) % 1) - 0.5)
        out = np.maximum(out, np.where(away < wide, tall * (1 - down + step), 0))
        at += wide * r.uniform(0.55, 1.5)
    return out


def layers(kind, sky, far, close, mist, glow, sun, dark, stars=0.0):
    """Ridges one behind the other, paler with distance and with mist between."""
    global rng
    rng = np.random.default_rng(77)
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    u, v = x / W, y / H
    d = np.hypot((u - sun[0]) * W / H, (v - sun[1]) * 1.2)
    img = ramp(v / 0.75, sky)
    wisps = smooth(0.45, 0.75, fbm(W, H, 3, 16, 7)) * smooth(0.62, 0.2, v)
    img += wisps[..., None] * np.array(mist) * (0.22 if dark else 0.3)
    near = np.exp(-((d / 0.4) ** 1.2))
    img += near[..., None] * np.array(glow)
    if stars:
        bright = rng.random((H, W)) > 0.9994
        points = Image.fromarray((bright * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))
        img += (np.asarray(points, np.float32) / 255 * 3.2 * stars * smooth(0.5, 0.1, v) * (1 - wisps))[..., None]
    count = 6
    for i in range(count):
        t = i / (count - 1)
        base = 0.43 + 0.47 * t
        wave = fbm(W, H, [5, 3, 2][["peak", "pine", "dune"].index(kind)] + (i if kind != "dune" else 0), 1, 7 if kind == "peak" else 2, 0.5)[H // 2]
        if kind == "peak":
            sharp = 1 - np.abs(2 * fbm(W, H, 4 + i, 1, 7, 0.47)[H // 3] - 1)
            top = base - (sharp - 0.72) * (0.5 - 0.2 * t) - (wave - 0.5) * 0.1
        elif kind == "pine":
            top = base - (wave - 0.5) * 0.24 - pines(i, 22 + 200 * t**1.5, x[0]) / H
        else:
            top = base + 0.02 - (wave - 0.5) * (0.26 - 0.08 * t)
        mask = smooth(-0.0012, 0.0015, v - top[None, :])
        below = np.clip(v - top[None, :], 0, 1)
        body = np.array(far) * (1 - t) + np.array(close) * t
        tone = np.repeat(body[None, None, :], H, 0).repeat(W, 1).astype(np.float32)
        light = np.exp(-(((u - sun[0]) / 0.38) ** 2))
        if kind == "peak":
            grain = fbm(W, H, 16, 20, 6, 0.6)
            tone *= (0.8 + 0.4 * grain)[..., None]
        if kind == "dune":
            # One side of each crest lies in the light.
            slope = np.gradient(np.convolve(np.pad(top, 40, "edge"), np.ones(81) / 81, "valid"))
            lit = smooth(-0.0002, 0.0004, slope * (1 if sun[0] > 0.5 else -1))
            ripple = np.sin((v + 0.02 * fbm(W, H, 5, 4, 3)) * (900 - 500 * t)) * 0.03
            tone *= (0.84 + 0.3 * lit[None, :] * np.exp(-below / 0.12) + ripple * t)[..., None]
        tone += (np.exp(-below / 0.012) * light)[..., None] * np.array(glow) * (0.5 if dark else 0.2)
        # Mist gathers at the foot of each ridge.
        fog = smooth(0.02, 0.2, below) * (1 - t) ** 0.8 * (0.35 if kind == "dune" else 0.75)
        fog *= 0.65 + 0.7 * fbm(W, H, 4, 7, 4)
        tone = tone * (1 - fog[..., None]) + np.array(mist) * fog[..., None]
        img = img * (1 - mask[..., None]) + tone * mask[..., None]
    img += (rng.random((H, W, 1)) - 0.5) * 0.014
    out = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8))
    return out.filter(ImageFilter.GaussianBlur(0.7))


def finish(img):
    img = img + (rng.random((H, W, 1)) - 0.5) * 0.014
    out = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8))
    return out.filter(ImageFilter.GaussianBlur(0.7))


def over(img, mask, colour):
    return img * (1 - mask[..., None]) + np.asarray(colour) * mask[..., None]


def start(seed, sky, horizon, mist, glow, sun, dark):
    """Coordinates, and a sky with thin clouds and a low sun."""
    global rng
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    u, v = x / W, y / H
    img = ramp(v / horizon, sky)
    wisps = smooth(0.46, 0.74, 0.5 * fbm(W, H, 3, 18, 7) + 0.5 * fbm(W, H, 6, 30, 6))
    img += (wisps * smooth(horizon, horizon - 0.25, v))[..., None] * np.array(mist) * (0.3 if dark else 0.28)
    d = np.hypot((u - sun[0]) * W / H, (v - sun[1]) * 1.2)
    img += np.exp(-((d / 0.4) ** 1.2))[..., None] * np.array(glow)
    return u, v, img


def water(u, v, horizon, sea, glow, sun):
    depth = np.clip((v - horizon) / (1 - horizon), 0, 1)
    rows = np.clip(np.log1p(depth * 14) / np.log(15) * (H - 1), 0, H - 1).astype(int)
    cols = np.clip(((u - 0.5) / (0.35 + depth * 1.3) * 0.62 + 0.5) * (W - 1), 0, W - 1).astype(int)
    swell = fbm(W, H, 20, 62, 5, 0.62)[rows, cols]
    path = np.exp(-(((u - sun[0]) * W / H / (0.1 + depth * 0.42)) ** 2))
    glint = smooth(0.5, 0.7, swell) * (0.15 + path)
    return ramp(depth, sea) * (0.84 + 0.32 * swell[..., None]) + glint[..., None] * np.array(glow) * 0.8


def beach(sky, sea, wet, dry, foam, mist, glow, sun, dark):
    horizon = 0.44
    u, v, img = start(5, sky, horizon, mist, glow, sun, dark)
    img = np.where((v >= horizon)[..., None], water(u, v, horizon, sea, glow, sun), img)
    wander = (fbm(W, H, 5, 1, 4)[H // 2] - 0.5) * 0.12
    shore = 0.6 + 0.3 * (1 - u[0]) ** 1.6 + wander
    below = v - shore[None, :]
    grain = fbm(W, H, 60, 50, 5, 0.7)
    lace = fbm(W, H, 34, 40, 5, 0.65)
    sand = np.array(wet) + (np.array(dry) - np.array(wet)) * smooth(0.05, 0.16, below)[..., None]
    sand = sand * (0.88 + 0.24 * grain[..., None])
    img = over(img, smooth(-0.002, 0.004, below), sand)
    # Each wave is a line of foam, and lace where it runs out.
    for at, size in ((0.0, 0.011), (-0.055, 0.007), (-0.1, 0.004)):
        bend = at + (fbm(W, H, 7, 1, 4)[H // 3] - 0.5) * 0.03
        line = np.exp(-(((below - bend[None, :]) / size) ** 2))
        run = np.where(below < bend[None, :], np.exp((below - bend[None, :]) / 0.03), 0) * smooth(0.48, 0.62, lace)
        img = over(img, np.clip(line * (0.5 + 0.6 * lace) + 0.5 * run, 0, 1) * (1 if at == 0 else 0.7), foam)
    return finish(img)


def cliffs(sky, sea, far, close, grass, foam, mist, glow, sun, dark):
    horizon = 0.56
    u, v, img = start(8, sky, horizon, mist, glow, sun, dark)
    img = np.where((v >= horizon)[..., None], water(u, v, horizon, sea, glow, sun), img)
    # Layers of rock that dip and break, and gullies down the face.
    bend = (v * H + 90 * (fbm(W, H, 9, 5, 5) - 0.5) + 50 * u).astype(int) % H
    strata = fbm(W, H, 3, 60, 4, 0.6)[bend, (u * (W - 1)).astype(int)]
    lean = np.clip(u * W + 120 * (fbm(W, H, 12, 9, 5) - 0.5), 0, W - 1).astype(int)
    cracks = fbm(W, H, 70, 4, 5, 0.6)[(v * (H - 1)).astype(int), lean]
    # Where each headland ends, how high it stands and where it meets the sea.
    heads = [(0.5, 0.47, 0.575), (0.6, 0.41, 0.61), (0.7, 0.33, 0.67), (0.81, 0.24, 0.78), (0.91, 0.12, 0.98)]
    for i, (end, height, foot) in enumerate(heads):
        t = i / (len(heads) - 1)
        rough = (fbm(H, 8, 9, 1, 6, 0.6)[3] - 0.5) * (0.03 + 0.05 * t)
        rows = v[:, 0]
        fall = np.clip((rows - height) / (foot - height), 0, 1)
        face = end - 0.035 * fall - 0.02 * np.floor(fall * 4) / 4 + rough
        top = height + 0.05 * np.exp(-np.clip(u[0] - end, 0, 1) / 0.05) - 0.02 + (fbm(W, 8, 9, 1, 5)[3] - 0.5) * 0.035
        mask = smooth(-0.001, 0.0015, u - face[:, None]) * smooth(-0.001, 0.0015, v - top[None, :])
        base = foot + 0.05 * np.clip(u - end, 0, 1)
        mask = mask * smooth(0.002, -0.002, v - base)
        rock = (np.array(far) * (1 - t) + np.array(close) * t) * (0.55 + 0.3 * strata + 0.25 * cracks + 0.35 * fbm(W, H, 30, 24, 6, 0.65))[..., None]
        rock += (np.exp(-np.clip(u - face[:, None], 0, 1) / 0.03))[..., None] * np.array(glow) * (0.45 if dark else 0.3)
        turf = smooth(0.016 + 0.03 * t, 0.006, v - top[None, :] - 0.02 * cracks)
        rock = over(rock, turf, np.array(grass) * (1 - 0.35 * (1 - t)) + np.array(far) * 0.35 * (1 - t))
        rock = over(rock, smooth(base - 0.1, base, v) * 0.35 * (1 - t), mist)
        img = over(img, mask, rock)
        surf = np.exp(-(((v - base - 0.003) / (0.004 + 0.008 * t)) ** 2)) * smooth(end - 0.09, end - 0.03, u)
        img = over(img, np.clip(surf * (0.3 + cracks), 0, 1) * 0.75, foam)
    return finish(img)


def hills(img, u, v, rows, far, close, mist, glow, sun, sharpness):
    for i, base in enumerate(rows):
        t = i / max(len(rows) - 1, 1)
        sharp = 1 - np.abs(2 * fbm(W, H, 4 + i, 1, 7, 0.47)[H // 3] - 1)
        top = base - (sharp - 0.72) * sharpness * (1 - 0.35 * t)
        below = np.clip(v - top[None, :], 0, 1)
        tone = (np.array(far) * (1 - t) + np.array(close) * t) * (0.8 + 0.4 * fbm(W, H, 16, 20, 6, 0.6))[..., None]
        tone += (np.exp(-below / 0.012) * np.exp(-(((u - sun[0]) / 0.3) ** 2)))[..., None] * np.array(glow) * 0.4
        tone = over(tone, smooth(0.02, 0.17, below) * 0.7 * (1 - 0.5 * t), mist)
        img = over(img, smooth(-0.0012, 0.0015, v - top[None, :]), tone)
    return img


def road(sky, far, close, land, tar, paint, mist, glow, sun, dark):
    """A road that winds from the viewer to the hills."""
    horizon = 0.56
    u, v, img = start(21, sky, horizon, mist, glow, sun, dark)
    img = hills(img, u, v, (0.5, 0.54, 0.58), far, close, mist, glow, sun, 0.42)
    depth = np.clip((v - horizon) / (1 - horizon), 1e-4, 1)
    away = 1 / (depth + 0.045)
    rough = fbm(W, H, 50, 60, 6, 0.65)
    ground = ramp(depth, land) * (0.72 + 0.56 * rough[..., None] if dark else 0.9 + 0.2 * rough[..., None])
    ground += (np.exp(-depth / 0.25) * np.exp(-(((u - sun[0]) / 0.35) ** 2)))[..., None] * np.array(glow) * 0.5
    middle = 0.34 + 0.13 * np.sin(away * 0.62 + 0.3) * (0.25 + depth) ** 0.5 + 0.1 * depth
    half = 0.004 + 0.2 * depth**1.15
    side = (u - middle) / half
    soft = 0.0011 / half
    on = smooth(1 + soft, 1 - soft, np.abs(side))
    ground = over(ground, smooth(1.3, 1.0, np.abs(side)) * 0.45, np.array(tar) * 1.35)
    ground = over(ground, on, np.array(tar) * (0.88 + 0.24 * rough[..., None]))
    edges = smooth(0.035 + soft, 0.02, np.abs(np.abs(side) - 0.9))
    dashes = smooth(0.03 + soft, 0.015, np.abs(side)) * (np.sin(away * 9) > -0.1)
    ground = over(ground, np.clip(edges + dashes, 0, 1) * on * 0.8, paint)
    img = over(img, smooth(-0.001, 0.0015, v - horizon), ground)
    return finish(img)


def rider(pen, x, y, s, turn):
    """A cyclist from the side. The wheels stand on y and s is their radius."""
    at = lambda a, b: (x + a * s, y + b * s)
    line = lambda points, width: pen.line([at(*q) for q in points], fill=255, width=max(1, int(width * s)), joint="curve")
    disc = lambda a, b, r: pen.ellipse([*at(a - r, b - r), *at(a + r, b + r)], fill=255)
    for hub in (-1.5, 1.5):
        pen.ellipse([*at(hub - 1, -2), *at(hub + 1, 0)], outline=255, width=max(1, int(0.12 * s)))
        for k in range(7):
            a = k * np.pi / 7 + turn
            line([(hub + 0.95 * np.cos(a), -1 + 0.95 * np.sin(a)), (hub - 0.95 * np.cos(a), -1 - 0.95 * np.sin(a))], 0.02)
    crank, seat, head = (-0.2, -0.95), (-0.75, -2.75), (1.1, -2.6)
    line([(-1.5, -1), crank, seat, (-1.5, -1)], 0.1)
    line([crank, head, seat], 0.12)
    line([(1.5, -1), head, (1.05, -2.95), (1.5, -2.95), (1.62, -2.6)], 0.11)
    line([(-1.05, -2.85), (-0.45, -2.85)], 0.16)
    hip, shoulder = (-0.7, -3.1), (0.75, -4.35)
    line([hip, (0.0, -3.95), shoulder], 0.62)
    disc(*hip, 0.36)
    disc(*shoulder, 0.3)
    line([shoulder, (0.95, -3.55), (1.45, -3.0)], 0.22)
    for sign in (1, -1):
        foot = (crank[0] + 0.42 * np.cos(turn) * sign, crank[1] + 0.42 * np.sin(turn) * sign)
        knee = ((hip[0] + foot[0]) / 2 + 0.68, (hip[1] + foot[1]) / 2 - 0.2)
        line([hip, knee], 0.42)
        disc(*knee, 0.2)
        line([knee, foot], 0.24)
        line([(foot[0] - 0.15, foot[1]), (foot[0] + 0.3, foot[1] + 0.06)], 0.16)
    line([shoulder, (1.1, -4.75)], 0.26)
    disc(1.2, -4.95, 0.36)
    pen.polygon([at(0.72, -5.0), at(0.95, -5.4), at(1.4, -5.42), at(1.65, -5.1), at(1.6, -4.98)], fill=255)


def cycling(sky, far, close, front, mist, glow, sun, dark):
    """Riders in a line on a hill road, before the sun."""
    u, v, img = start(33, sky, 0.72, mist, glow, sun, dark)
    disc = np.hypot((u - sun[0]) * W / H, v - sun[1])
    img = over(img, smooth(0.085, 0.081, disc) * (0.55 if dark else 0.75), np.clip(np.array(sky[-1][1]) + np.array(glow) * 0.9, 0, 1))
    img = hills(img, u, v, (0.6, 0.66, 0.72), far, close, mist, glow, sun, 0.3)
    crest = lambda a: 0.77 - 0.035 * np.sin(a * 5.2 + 0.4) - 0.03 * a
    below = v - crest(u)
    grass = (noise(W, H, W // 5, 1)[H // 2] - 0.3) * 0.012
    tone = np.array(front) * (0.8 + 0.5 * fbm(W, H, 40, 40, 5, 0.6))[..., None]
    tone += (np.exp(-np.clip(below, 0, 1) / 0.008) * np.exp(-(((u - sun[0]) / 0.3) ** 2)))[..., None] * np.array(glow) * 0.5
    img = over(img, smooth(-0.001, 0.0012, below), tone)
    big = 3
    sheet = Image.new("L", (W * big, H * big))
    pen = ImageDraw.Draw(sheet)
    for i, at in enumerate((0.035, 0.265, 0.345, 0.425, 0.945)):
        rider(pen, at * W * big, (crest(at) + 0.002) * H * big, 21 * big, 0.5 + i * 0.9)
    riders = np.asarray(sheet.resize((W, H), Image.LANCZOS), np.float32) / 255
    img = over(img, riders, np.array(front) * 0.8)
    img = over(img, smooth(0.0, 0.01, below + grass[None, :]), tone)
    return finish(img)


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
scenes = {
    "sea-dark": evening,
    "sea-light": morning,
    "mountains-dark": layers(
        "peak", sky=[(0, (0.05, 0.08, 0.2)), (0.45, (0.15, 0.2, 0.42)), (0.8, (0.42, 0.38, 0.58)), (1, (0.66, 0.47, 0.56))],
        far=(0.3, 0.33, 0.53), close=(0.025, 0.035, 0.08), mist=(0.4, 0.41, 0.62), glow=(0.3, 0.17, 0.16), sun=(0.3, 0.5), dark=True, stars=1.0,
    ),
    "mountains-light": layers(
        "peak", sky=[(0, (0.58, 0.72, 0.9)), (0.5, (0.76, 0.84, 0.94)), (1, (0.96, 0.9, 0.88))],
        far=(0.72, 0.79, 0.89), close=(0.42, 0.5, 0.63), mist=(0.93, 0.94, 0.97), glow=(0.14, 0.09, 0.04), sun=(0.3, 0.4), dark=False,
    ),
    "forest-dark": layers(
        "pine", sky=[(0, (0.07, 0.15, 0.17)), (0.5, (0.18, 0.32, 0.32)), (1, (0.45, 0.55, 0.44))],
        far=(0.24, 0.38, 0.36), close=(0.015, 0.045, 0.045), mist=(0.36, 0.5, 0.45), glow=(0.34, 0.27, 0.1), sun=(0.3, 0.38), dark=True,
    ),
    "forest-light": layers(
        "pine", sky=[(0, (0.72, 0.84, 0.86)), (0.5, (0.85, 0.91, 0.89)), (1, (0.96, 0.95, 0.88))],
        far=(0.76, 0.85, 0.82), close=(0.4, 0.55, 0.51), mist=(0.94, 0.96, 0.93), glow=(0.12, 0.09, 0.02), sun=(0.3, 0.36), dark=False,
    ),
    "sand-dark": layers(
        "dune", sky=[(0, (0.14, 0.08, 0.22)), (0.45, (0.42, 0.18, 0.36)), (0.8, (0.78, 0.36, 0.37)), (1, (0.9, 0.5, 0.38))],
        far=(0.6, 0.29, 0.33), close=(0.11, 0.045, 0.09), mist=(0.72, 0.36, 0.38), glow=(0.3, 0.17, 0.08), sun=(0.3, 0.42), dark=True, stars=0.5,
    ),
    "sand-light": layers(
        "dune", sky=[(0, (0.68, 0.78, 0.9)), (0.5, (0.9, 0.87, 0.9)), (1, (0.99, 0.9, 0.84))],
        far=(0.95, 0.84, 0.78), close=(0.82, 0.65, 0.57), mist=(0.98, 0.92, 0.88), glow=(0.1, 0.07, 0.02), sun=(0.3, 0.38), dark=False,
    ),
    "beach-dark": beach(
        sky=[(0, (0.1, 0.13, 0.27)), (0.5, (0.36, 0.28, 0.42)), (1, (0.86, 0.5, 0.42))],
        sea=[(0, (0.5, 0.36, 0.42)), (0.3, (0.16, 0.25, 0.36)), (1, (0.06, 0.2, 0.26))],
        wet=(0.27, 0.2, 0.22), dry=(0.4, 0.28, 0.23), foam=(0.72, 0.6, 0.62), mist=(0.8, 0.45, 0.46), glow=(0.32, 0.17, 0.07), sun=(0.3, 0.4), dark=True,
    ),
    "beach-light": beach(
        sky=[(0, (0.5, 0.74, 0.92)), (0.6, (0.74, 0.88, 0.95)), (1, (0.95, 0.95, 0.92))],
        sea=[(0, (0.45, 0.72, 0.82)), (0.35, (0.45, 0.8, 0.83)), (1, (0.66, 0.9, 0.87))],
        wet=(0.82, 0.74, 0.62), dry=(0.95, 0.88, 0.76), foam=(1, 1, 1), mist=(0.9, 0.9, 0.9), glow=(0.1, 0.08, 0.03), sun=(0.3, 0.3), dark=False,
    ),
    "cliffs-dark": cliffs(
        sky=[(0, (0.1, 0.16, 0.25)), (0.5, (0.27, 0.33, 0.42)), (1, (0.78, 0.55, 0.4))],
        sea=[(0, (0.4, 0.38, 0.4)), (0.3, (0.13, 0.22, 0.29)), (1, (0.04, 0.09, 0.13))],
        far=(0.36, 0.33, 0.36), close=(0.17, 0.12, 0.11), grass=(0.15, 0.2, 0.12), foam=(0.6, 0.6, 0.62), mist=(0.5, 0.45, 0.46), glow=(0.34, 0.19, 0.07), sun=(0.27, 0.5), dark=True,
    ),
    "cliffs-light": cliffs(
        sky=[(0, (0.55, 0.74, 0.91)), (0.6, (0.78, 0.88, 0.95)), (1, (0.95, 0.94, 0.92))],
        sea=[(0, (0.6, 0.77, 0.86)), (0.4, (0.46, 0.7, 0.8)), (1, (0.4, 0.64, 0.75))],
        far=(0.84, 0.85, 0.87), close=(0.78, 0.7, 0.6), grass=(0.56, 0.69, 0.45), foam=(1, 1, 1), mist=(0.93, 0.95, 0.97), glow=(0.1, 0.08, 0.04), sun=(0.27, 0.4), dark=False,
    ),
    "road-dark": road(
        sky=[(0, (0.1, 0.11, 0.24)), (0.5, (0.35, 0.24, 0.38)), (1, (0.86, 0.47, 0.32))],
        far=(0.42, 0.3, 0.4), close=(0.13, 0.1, 0.16), land=[(0, (0.3, 0.19, 0.17)), (1, (0.1, 0.075, 0.07))], tar=(0.13, 0.115, 0.14), paint=(0.72, 0.6, 0.48),
        mist=(0.62, 0.37, 0.37), glow=(0.34, 0.18, 0.06), sun=(0.3, 0.46), dark=True,
    ),
    "road-light": road(
        sky=[(0, (0.55, 0.74, 0.93)), (0.6, (0.8, 0.89, 0.96)), (1, (0.97, 0.95, 0.91))],
        far=(0.72, 0.79, 0.88), close=(0.52, 0.62, 0.65), land=[(0, (0.78, 0.82, 0.66)), (1, (0.64, 0.72, 0.5))], tar=(0.62, 0.64, 0.69), paint=(1, 1, 1),
        mist=(0.92, 0.94, 0.95), glow=(0.1, 0.08, 0.03), sun=(0.3, 0.4), dark=False,
    ),
    "cycling-dark": cycling(
        sky=[(0, (0.13, 0.1, 0.24)), (0.45, (0.44, 0.22, 0.32)), (1, (0.93, 0.53, 0.27))],
        far=(0.5, 0.28, 0.31), close=(0.2, 0.11, 0.17), front=(0.055, 0.035, 0.06), mist=(0.74, 0.4, 0.32), glow=(0.3, 0.19, 0.06), sun=(0.345, 0.56), dark=True,
    ),
    "cycling-light": cycling(
        sky=[(0, (0.58, 0.76, 0.93)), (0.55, (0.84, 0.89, 0.94)), (1, (0.99, 0.92, 0.82))],
        far=(0.77, 0.83, 0.89), close=(0.58, 0.69, 0.7), front=(0.36, 0.46, 0.42), mist=(0.95, 0.94, 0.92), glow=(0.08, 0.07, 0.03), sun=(0.345, 0.56), dark=False,
    ),
}
for name, picture in scenes.items():
    picture.save(f"web/scene/{name}.webp", quality=74 if "dark" in name else 70, method=6)
