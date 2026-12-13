#!/usr/bin/env python3
"""Genera tutte le icone app dal marchio FDC ufficiale (logo app).

Sorgente: resources/icon-source-1024.png (faccia FDC su bianco).
Produce: icone web/PWA, .ico Windows, mipmap Android (se android/ esiste),
AppIcon iOS (se ios/ esiste). Nessuna trasparenza per iOS.
"""
import json
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "resources" / "icon-source-1024.png"
CREMA = (255, 248, 231)


def square(im: Image.Image) -> Image.Image:
    side = max(im.size)
    out = Image.new("RGB", (side, side), (255, 255, 255))
    out.paste(im, ((side - im.width) // 2, (side - im.height) // 2))
    return out


def padded(im: Image.Image, size: int, pad_ratio: float, bg=CREMA) -> Image.Image:
    canvas = Image.new("RGB", (size, size), bg)
    inner = int(size * (1 - pad_ratio * 2))
    canvas.paste(im.resize((inner, inner), Image.LANCZOS),
                 ((size - inner) // 2, (size - inner) // 2))
    return canvas


def rounded(im: Image.Image, size: int) -> Image.Image:
    base = im.resize((size, size), Image.LANCZOS).convert("RGBA")
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, size, size], radius=size // 5, fill=255)
    base.putalpha(mask)
    return base


def main() -> None:
    src = square(Image.open(SRC).convert("RGB"))
    icons = ROOT / "public" / "icons"
    icons.mkdir(parents=True, exist_ok=True)
    for size in (64, 192, 512, 1024):
        src.resize((size, size), Image.LANCZOS).save(icons / f"icon-{size}.png")
    padded(src, 512, 0.12).save(icons / "icon-maskable-512.png")
    print("web/PWA icons ok")

    ico_sizes = [(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)]
    src.resize((256, 256), Image.LANCZOS).save(ROOT / "resources" / "icon.ico", sizes=ico_sizes)
    print("windows icon.ico ok")

    android_res = ROOT / "android" / "app" / "src" / "main" / "res"
    if android_res.exists():
        densities = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
        for name, size in densities.items():
            folder = android_res / f"mipmap-{name}"
            folder.mkdir(parents=True, exist_ok=True)
            src.resize((size, size), Image.LANCZOS).save(folder / "ic_launcher.png")
            rounded(src, size).save(folder / "ic_launcher_round.png")
            # Adaptive icon foreground: 108dp, marchio entro la safe zone.
            fg = int(size * 108 / 48)
            padded(src, fg, 0.18).save(folder / "ic_launcher_foreground.png")
        values = android_res / "values"
        values.mkdir(parents=True, exist_ok=True)
        (values / "ic_launcher_background.xml").write_text(
            '<?xml version="1.0" encoding="utf-8"?>\n'
            "<resources>\n"
            '    <color name="ic_launcher_background">#FFF8E7</color>\n'
            "</resources>\n",
            encoding="utf-8",
        )
        print("android mipmap ok")
    else:
        print("android/ assente: salto mipmap (rieseguire dopo cap add android)")

    ios_assets = ROOT / "ios" / "App" / "App" / "Assets.xcassets" / "AppIcon.appiconset"
    if ios_assets.exists():
        # iOS: niente trasparenza, niente angoli arrotondati (li fa il sistema).
        src.resize((1024, 1024), Image.LANCZOS).save(ios_assets / "AppIcon-512@2x.png")
        contents = {
            "images": [
                {
                    "filename": "AppIcon-512@2x.png",
                    "idiom": "universal",
                    "platform": "ios",
                    "size": "1024x1024",
                }
            ],
            "info": {"author": "xcode", "version": 1},
        }
        (ios_assets / "Contents.json").write_text(
            json.dumps(contents, indent=2) + "\n", encoding="utf-8"
        )
        print("ios AppIcon ok")
    else:
        print("ios/ assente: salto AppIcon (rieseguire dopo cap add ios)")


def splash(src: Image.Image) -> None:
    targets = list((ROOT / "android" / "app" / "src" / "main" / "res").glob("drawable*/splash.png"))
    targets += list((ROOT / "ios" / "App" / "App" / "Assets.xcassets" / "Splash.imageset").glob("*.png"))
    for target in targets:
        with Image.open(target) as old:
            w, h = old.size
        canvas = Image.new("RGB", (w, h), CREMA)
        side = int(min(w, h) * 0.42)
        canvas.paste(src.resize((side, side), Image.LANCZOS), ((w - side) // 2, (h - side) // 2))
        canvas.save(target)
    if targets:
        print(f"splash ok ({len(targets)} file)")
    # Vettori default Capacitor non referenziati dall'adaptive icon FDC.
    for stale in [
        ROOT / "android/app/src/main/res/drawable-v24/ic_launcher_foreground.xml",
        ROOT / "android/app/src/main/res/drawable/ic_launcher_background.xml",
    ]:
        stale.unlink(missing_ok=True)


if __name__ == "__main__":
    main()
    splash(square(Image.open(SRC).convert("RGB")))
