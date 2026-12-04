"""Procedural warm paper texture (original, no external assets)."""
import numpy as np, sys
from PIL import Image, ImageFilter
rng = np.random.default_rng(11)
W, H = 1080, 1920
base = np.array([0xe9, 0xdf, 0xc9], np.float32)
def blur_noise(scale, amp):
    n = rng.standard_normal((H // scale + 2, W // scale + 2)).astype(np.float32)
    im = Image.fromarray(((n * 0.15 + 0.5).clip(0, 1) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)
    return (np.asarray(im, np.float32) / 255 - 0.5) * amp
lum = blur_noise(240, 22) + blur_noise(60, 10) + blur_noise(8, 5) + rng.standard_normal((H, W)) * 3.2
# fibres
fib = Image.new("L", (W, H), 0)
from PIL import ImageDraw
d = ImageDraw.Draw(fib)
for _ in range(900):
    x, y = rng.uniform(0, W), rng.uniform(0, H)
    a = rng.uniform(0, np.pi); l = rng.uniform(6, 26)
    d.line([x, y, x + l * np.cos(a), y + l * np.sin(a)], fill=int(rng.uniform(40, 90)), width=1)
fib = np.asarray(fib.filter(ImageFilter.GaussianBlur(0.6)), np.float32) / 255 * -14
yy, xx = np.mgrid[0:H, 0:W]
vig = -18 * (((xx - W / 2) / (W * 0.75)) ** 2 + ((yy - H / 2) / (H * 0.75)) ** 2)
img = base[None, None, :] + (lum + fib + vig)[..., None] * np.array([1.0, 0.97, 0.9])
Image.fromarray(img.clip(0, 255).astype(np.uint8)).save(sys.argv[1], quality=92)
