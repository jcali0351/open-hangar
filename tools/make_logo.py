"""Open Hangar logo: a hangar gable (roof, open doors, a planform inside) beside the wordmark OPEN HANGAR.
White on transparent for the navy header (img/brand/open-hangar-logo.png), navy on transparent for light
backgrounds (-navy.png), and the stacked mark as the tab icon (favicon.png, 256 px). Bahnschrift (Windows) for the type."""
from PIL import Image, ImageDraw, ImageFont
FONT = "C:/Windows/Fonts/bahnschrift.ttf"
def font(size, style=b"Bold Condensed"):
    f = ImageFont.truetype(FONT, size)
    try: f.set_variation_by_name(style)
    except Exception: pass
    return f
def mark(d, x, y, s, col, cut):
    # gable roof, walls, open door with a small aircraft planform inside
    w = s; h = s * 0.82
    roof = [(x, y + h * 0.38), (x + w / 2, y), (x + w, y + h * 0.38)]
    d.line(roof, fill=col, width=int(s * 0.1), joint="curve")
    d.rectangle([x + w * 0.08, y + h * 0.36, x + w * 0.92, y + h], fill=col)
    d.rectangle([x + w * 0.24, y + h * 0.52, x + w * 0.76, y + h], fill=cut)      # the open doors
    cx, cy, k = x + w / 2, y + h * 0.78, s * 0.2                                    # planform: fuselage, wings, tail
    d.polygon([(cx, cy - k * 1.05), (cx + k * 0.12, cy - k * 0.6), (cx + k * 0.95, cy - k * 0.05), (cx + k * 0.95, cy + k * 0.12), (cx + k * 0.12, cy - k * 0.05),
               (cx + k * 0.1, cy + k * 0.55), (cx + k * 0.38, cy + k * 0.78), (cx + k * 0.38, cy + k * 0.9), (cx, cy + k * 0.8), (cx - k * 0.38, cy + k * 0.9),
               (cx - k * 0.38, cy + k * 0.78), (cx - k * 0.1, cy + k * 0.55), (cx - k * 0.12, cy - k * 0.05), (cx - k * 0.95, cy + k * 0.12), (cx - k * 0.95, cy - k * 0.05),
               (cx - k * 0.12, cy - k * 0.6)], fill=col)
def logo(col, path):
    H = 200; im = Image.new("RGBA", (1100, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    mark(d, 8, 22, 150, col, (0, 0, 0, 0))
    f = font(118); d.text((190, H / 2 + 4), "OPEN HANGAR", font=f, fill=col, anchor="lm")
    im = im.crop(im.getbbox()); pad = 6
    out = Image.new("RGBA", (im.width + pad * 2, im.height + pad * 2), (0, 0, 0, 0)); out.paste(im, (pad, pad)); out.save(path)
    print(path, out.size)
logo((255, 255, 255, 255), "img/brand/open-hangar-logo.png")
logo((30, 58, 95, 255), "img/brand/open-hangar-logo-navy.png")
fav = Image.new("RGBA", (256, 256), (30, 58, 95, 255)); d = ImageDraw.Draw(fav)
d.rounded_rectangle([0, 0, 255, 255], radius=44, fill=(30, 58, 95, 255))
mark(d, 38, 46, 180, (247, 245, 241, 255), (30, 58, 95, 255))
fav.save("img/brand/favicon.png"); print("favicon")
