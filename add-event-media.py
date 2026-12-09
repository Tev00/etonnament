#!/usr/bin/env python3
"""
Prépare les photos / vidéos / logos des événements pour le site.

    python3 add-event-media.py              # traite tous les dossiers de event-media/
    python3 add-event-media.py 2026-11-30-rochefort   # un seul événement

Entrée  : event-media/<AAAA-MM-JJ-ville>/  (fichiers bruts, ordre alphabétique = ordre dans la pile)
Sortie  : site/assets/events/<AAAA-MM-JJ-ville>/  (versions réduites, sans métadonnées GPS)
          site/assets/events/events-media.json    (liste lue par le site)

- photos  (jpg, png, webp, heic) -> 01.jpg, 02.jpg… (1400 px max, JPEG qualité 80, rotation EXIF appliquée,
            métadonnées supprimées)
- vidéos  (mp4, mov, m4v) -> NN.mp4 compressé avec ffmpeg (720×1280 max, H.264), à défaut avconvert (macOS, basse définition) ; .webm copié tel quel
- partner (tout fichier image dont le nom contient « partner », « partenaire » ou « logo ») -> partner.png… affiché uniquement sur les événements à venir (480 px max, transparence conservée)

Seuls les dossiers dont le contenu a changé sont retraités. Ce script ne commite ni ne publie rien.
"""
import hashlib
import json
import os
import re
import shutil
import struct
import subprocess
import sys
import tempfile
from pathlib import Path

try:
    from PIL import Image, ImageOps
except ImportError:
    sys.exit("Pillow est requis : python3 -m pip install pillow")

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "event-media"
OUT = ROOT / "site" / "assets" / "events"
MANIFEST = OUT / "events-media.json"

PHOTO_MAX, PHOTO_Q, LOGO_MAX = 1400, 80, 480
VIDEO_WARN_MB = 15
VIDEO_CRF = 28  # plus haut = plus léger
IMG_EXT = {".jpg", ".jpeg", ".png", ".webp", ".heic", ".heif"}
VID_EXT = {".mp4", ".mov", ".m4v", ".webm"}


def natural(s):
    return [int(t) if t.isdigit() else t.lower() for t in re.split(r"(\d+)", s)]


def signature(files):
    h = hashlib.sha1()
    for f in files:
        st = f.stat()
        h.update(f"{f.name}|{st.st_size}|{int(st.st_mtime)}".encode())
    return h.hexdigest()


def video_size(path):
    """Largeur/hauteur affichées d'un mp4 (atome tkhd, matrice de rotation comprise) ; None si introuvable."""
    try:
        data = path.read_bytes()
    except OSError:
        return None
    best = None
    pos = 0
    while True:
        i = data.find(b"tkhd", pos)
        if i < 0:
            break
        pos = i + 4
        try:
            ver = data[i + 4]
            m0 = i + 4 + 4 + (20 if ver == 0 else 32) + 16  # début de la matrice (après type, version/flags, durées, calques)
            a, b = struct.unpack(">ii", data[m0:m0 + 8])
            w, h = struct.unpack(">II", data[m0 + 36:m0 + 44])
        except (struct.error, IndexError):
            continue
        w, h = w / 65536, h / 65536
        if w and h:
            if abs(a) < abs(b):  # rotation de 90° : on échange
                w, h = h, w
            best = (round(w), round(h))
    return best


def to_jpeg_via_sips(src, tmpdir):
    out = Path(tmpdir) / (src.stem + ".jpg")
    subprocess.run(["sips", "-s", "format", "jpeg", str(src), "--out", str(out)], check=True,
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return out


def open_image(src, tmpdir):
    try:
        return Image.open(src)
    except Exception:
        if src.suffix.lower() in {".heic", ".heif"}:
            return Image.open(to_jpeg_via_sips(src, tmpdir))
        raise


def process_event(key, manifest):
    folder = SRC / key
    files = sorted((f for f in folder.iterdir() if f.is_file() and not f.name.startswith(".")), key=lambda f: natural(f.name))
    files = [f for f in files if f.suffix.lower() in IMG_EXT | VID_EXT]
    if not files:
        return "vide — rien à faire"
    sig = signature(files)
    dest = OUT / key
    if manifest.get(key, {}).get("sig") == sig and dest.exists():
        return "inchangé"

    if dest.exists():
        shutil.rmtree(dest)
    dest.mkdir(parents=True)
    media, logos, notes = [], [], []
    n = 0
    with tempfile.TemporaryDirectory() as tmp:
        for f in files:
            ext = f.suffix.lower()
            is_logo = any(w in f.stem.lower() for w in ("partner", "partenaire", "logo")) and ext in IMG_EXT
            if ext in IMG_EXT:
                img = ImageOps.exif_transpose(open_image(f, tmp))
                if is_logo:
                    img.thumbnail((LOGO_MAX, LOGO_MAX))
                    name = "partner.png" if not logos else f"partner-{len(logos) + 1}.png"
                    img.convert("RGBA").save(dest / name, optimize=True)
                    logos.append({"src": f"assets/events/{key}/{name}", "w": img.width, "h": img.height})
                else:
                    n += 1
                    img.thumbnail((PHOTO_MAX, PHOTO_MAX))
                    name = f"{n:02d}.jpg"
                    img.convert("RGB").save(dest / name, "JPEG", quality=PHOTO_Q, optimize=True, progressive=True)
                    media.append({"type": "image", "src": f"assets/events/{key}/{name}", "w": img.width, "h": img.height})
            else:
                n += 1
                name = f"{n:02d}{'.webm' if ext == '.webm' else '.mp4'}"
                target = dest / name
                size_mb = f.stat().st_size / 1e6
                if ext == ".webm" or (ext == ".mp4" and size_mb <= 8):
                    shutil.copy2(f, target)
                elif shutil.which("ffmpeg"):
                    # grand côté ≤ 1280 px (net même sur écran dense), H.264 + AAC, démarrage rapide, orientation appliquée
                    scale = "scale='if(gt(iw,ih),min(1280,iw),-2)':'if(gt(iw,ih),-2,min(1280,ih))'"
                    r = subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(f), "-vf", scale,
                                        "-c:v", "libx264", "-crf", str(VIDEO_CRF), "-preset", "medium", "-pix_fmt", "yuv420p",
                                        "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", str(target)],
                                       capture_output=True, text=True)
                    if r.returncode != 0 or not target.exists():
                        sys.exit(f"Compression impossible pour {f.name} : {r.stderr}")
                else:
                    notes.append("ffmpeg absent : compression basse définition (brew install ffmpeg pour mieux)")
                    r = subprocess.run(["avconvert", "--preset", "PresetMediumQuality", "--source", str(f),
                                        "--output", str(target), "--replace"], capture_output=True, text=True)
                    if r.returncode != 0 or not target.exists():
                        sys.exit(f"Compression impossible pour {f.name} : {r.stdout}{r.stderr}")
                out_mb = target.stat().st_size / 1e6
                if out_mb > VIDEO_WARN_MB:
                    notes.append(f"⚠ {name} pèse {out_mb:.0f} Mo (conseillé < {VIDEO_WARN_MB} Mo) : raccourcir la vidéo ?")
                item = {"type": "video", "src": f"assets/events/{key}/{name}"}
                vs = video_size(target)
                if vs:
                    item["w"], item["h"] = vs
                media.append(item)
    manifest[key] = {"sig": sig, "media": media, "logos": logos}
    total = sum(p.stat().st_size for p in dest.iterdir()) / 1e6
    msg = f"{len(media)} média(s), {len(logos)} partenaire(s), {total:.1f} Mo"
    return msg + ("\n    " + "\n    ".join(notes) if notes else "")


def main():
    if not SRC.is_dir():
        sys.exit("Dossier event-media/ introuvable.")
    keys = sys.argv[1:] or sorted(p.name for p in SRC.iterdir() if p.is_dir())
    OUT.mkdir(parents=True, exist_ok=True)
    manifest = json.loads(MANIFEST.read_text("utf-8")) if MANIFEST.exists() else {}
    for key in keys:
        if not (SRC / key).is_dir():
            print(f"  {key}: dossier introuvable dans event-media/")
            continue
        print(f"  {key}: {process_event(key, manifest)}")
    # un dossier supprimé de event-media/ disparaît aussi de la liste
    for key in list(manifest):
        if not (SRC / key).is_dir() and not sys.argv[1:]:
            manifest.pop(key)
            shutil.rmtree(OUT / key, ignore_errors=True)
    manifest = {k: v for k, v in manifest.items() if v.get("media") or v.get("logos")}
    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=1), "utf-8")
    print(f"\nListe mise à jour : {MANIFEST.relative_to(ROOT)}")
    print("Étape suivante : vérifier le site, puis `git add site/assets/events && git commit && git push`.")


if __name__ == "__main__":
    main()
