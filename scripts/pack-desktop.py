#!/usr/bin/env python3
"""Pacchetto desktop portatile (Windows .exe / Linux) senza Wine.

Scarica la build ufficiale Electron per la piattaforma, inserisce l'app
(dist + electron/main.cjs) in resources/app e produce uno zip in release/.
L'eseguibile Windows non è firmato: SmartScreen può chiedere conferma.
La firma Authenticode richiede un certificato di Manuel.
"""
import json
import shutil
import sys
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
APP_NAME = "Festival Creattivita"


def electron_version() -> str:
    pkg = ROOT / "node_modules" / "electron" / "package.json"
    return json.loads(pkg.read_text(encoding="utf-8"))["version"]


def main() -> None:
    platform = sys.argv[1] if len(sys.argv) > 1 else "win32"
    if platform not in {"win32", "linux"}:
        raise SystemExit("Uso: pack-desktop.py win32|linux")
    version = electron_version()
    cache = ROOT / "release" / ".cache"
    cache.mkdir(parents=True, exist_ok=True)
    archive = cache / f"electron-v{version}-{platform}-x64.zip"
    if not archive.exists():
        url = (
            "https://github.com/electron/electron/releases/download/"
            f"v{version}/electron-v{version}-{platform}-x64.zip"
        )
        print(f"Scarico {url}")
        urllib.request.urlretrieve(url, archive)
    out_dir = ROOT / "release" / f"{APP_NAME}-{platform}-x64"
    if out_dir.exists():
        shutil.rmtree(out_dir)
    out_dir.mkdir(parents=True)
    with zipfile.ZipFile(archive) as zf:
        zf.extractall(out_dir)

    exe = out_dir / ("electron.exe" if platform == "win32" else "electron")
    target = out_dir / (f"{APP_NAME}.exe" if platform == "win32" else APP_NAME)
    exe.rename(target)
    if platform == "linux":
        target.chmod(0o755)

    app_dir = out_dir / "resources" / "app"
    app_dir.mkdir(parents=True, exist_ok=True)
    shutil.copytree(ROOT / "dist", app_dir / "dist")
    shutil.copytree(ROOT / "electron", app_dir / "electron")
    (app_dir / "public" / "icons").mkdir(parents=True)
    for icon in (ROOT / "public" / "icons").glob("*.png"):
        shutil.copy2(icon, app_dir / "public" / "icons" / icon.name)
    (app_dir / "package.json").write_text(
        json.dumps(
            {
                "name": "festival-creattivita-app",
                "version": "0.1.0",
                "main": "electron/main.cjs",
            },
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )
    # Icona FDC accanto all'eseguibile (collegamenti/associazioni).
    shutil.copy2(ROOT / "resources" / "icon.ico", out_dir / "icon.ico")
    shutil.copy2(
        ROOT / "public" / "icons" / "icon-512.png", out_dir / "icon-512.png"
    )

    zip_path = ROOT / "release" / f"{APP_NAME}-{platform}-x64.zip"
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
        for file in sorted(out_dir.rglob("*")):
            if file.is_file():
                zf.write(file, file.relative_to(out_dir.parent))
    print(f"OK {target}")
    print(f"OK {zip_path} ({zip_path.stat().st_size // (1024 * 1024)} MB)")


if __name__ == "__main__":
    main()
