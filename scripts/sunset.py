# Colours the light scenes as a sunset, dark enough for white text:
#   python3 scripts/sunset.py
# It needs Pillow and numpy, like scene.py, and runs after it.
from pathlib import Path

import numpy as np
from PIL import Image

STOPS = [
    (0, (16, 9, 30)),
    (0.3, (52, 22, 72)),
    (0.55, (122, 38, 84)),
    (0.8, (186, 74, 70)),
    (1, (214, 112, 78)),
]
at = [s[0] for s in STOPS]
for path in sorted(Path("web/scene").glob("*-light.webp")):
    light = np.asarray(Image.open(path).convert("RGB")).astype(float) @ [0.3, 0.59, 0.11]
    low, high = np.percentile(light, [1, 99])
    light = np.clip((light - low) / (high - low), 0, 1) ** 1.35
    out = np.stack([np.interp(light, at, [s[1][c] for s in STOPS]) for c in range(3)], -1)
    # Darker toward the bottom, where the lists are.
    out *= np.linspace(1, 0.72, out.shape[0])[:, None, None]
    name = path.name.replace("light", "sunset")
    Image.fromarray(out.astype("uint8")).save(path.with_name(name), quality=74, method=6)
