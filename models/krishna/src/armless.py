# Paints the arms out of Krishna's side views (ref/left_body.png, right_body.png) and cuts the arm shawl's texture.
# Run with system Python from anywhere. Coordinates are pixels in the *_fine.png views divided by the crop scale.
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

HERE = Path(__file__).resolve().parent.parent
K, X0, Y0 = 425 / 740, 330, 150
to_px = lambda points: [(X0 + x / K, Y0 + y / K) for x, y in points]


def region(size, points):
    m = Image.new("L", size)
    ImageDraw.Draw(m).polygon(to_px(points), fill=255)
    return np.asarray(m) > 0


def blend(image, source, mask):
    share = ndi.gaussian_filter(ndi.binary_dilation(mask, iterations=3).astype(float), 3)[..., None]
    return image * (1 - share) + source * share


def march(image, mask, step):
    out, step = image.copy(), int(round(step / K))
    for x in np.nonzero(mask.any(0))[0]:
        out[mask[:, x], x] = out[mask[:, x], x - step]
    return out


def shifted(image, dx, dy):
    return np.roll(image, (int(round(-dy / K)), int(round(-dx / K))), (0, 1))


left = np.asarray(Image.open(HERE / "ref" / "left_fine.png").convert("RGB")).astype(float)
right = np.asarray(Image.open(HERE / "ref" / "right_fine.png").convert("RGB")).astype(float)
size = (left.shape[1], left.shape[0])
flat = np.full_like(left, 1.0) * np.array([112, 119, 157.0])
left = blend(left, flat, region(size, [(184, 188), (278, 188), (270, 300), (254, 396), (184, 396), (186, 300)]))
belt = region(size, [(180, 384), (258, 384), (244, 450), (226, 522), (146, 522), (160, 460)])
left = blend(left, march(left, belt, 46), belt)
left = blend(left, shifted(left, 4, 150), region(size, [(142, 512), (226, 512), (226, 575), (214, 612), (210, 672), (122, 672), (122, 560)]))
Image.fromarray(left.clip(0, 255).astype(np.uint8)).save(HERE / "ref" / "left_body.png")

mirror = left[:, ::-1]
move = (size[0] - 1 - (X0 + 105 / K)) - (X0 + 348 / K)
mirror = np.roll(mirror, -int(round(move)), 1)
right = blend(right, flat, region(size, [(160, 188), (258, 188), (258, 396), (186, 396), (163, 300)]))
right = blend(right, mirror, region(size, [(172, 388), (282, 384), (292, 560), (308, 600), (308, 650), (246, 680), (246, 835), (168, 835)]))
right = blend(right, shifted(right, 27, 0), region(size, [(166, 388), (195, 388), (195, 566), (166, 566)]))
Image.fromarray(right.clip(0, 255).astype(np.uint8)).save(HERE / "ref" / "right_body.png")

back = Image.open(HERE / "ref" / "back_fine.png").convert("RGB")
quad = to_px([(101, 345), (66, 718), (205, 752), (194, 345)])
cloth = np.asarray(back.transform((512, 1400), Image.QUAD, [c for p in quad for c in p], Image.BICUBIC)) / 255.0
cloth = cloth**1.2
grey = (cloth @ [0.3, 0.59, 0.11])[..., None]
Image.fromarray(((grey + (cloth - grey) * 1.22).clip(0, 1) * 255).astype(np.uint8)).save(HERE / "textures" / "shawl_color.png")
