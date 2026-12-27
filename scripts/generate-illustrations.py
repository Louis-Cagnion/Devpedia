#!/usr/bin/env python3
"""Draws the engraving of each page listed in scripts/illustrations/scenes.json with Codex.

A page already drawn is skipped, so a run stopped by the Codex quota resumes where it was.
"""
import argparse
import importlib.util
import json
import subprocess
import sys
import tempfile
import time
from datetime import datetime
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SCENES = ROOT / "scripts" / "illustrations" / "scenes.json"
OUTPUT_DIR = ROOT / "assets" / "illustrations" / "pages"
MANIFEST = ROOT / "structure" / "illustrations.json"
STYLE_REFERENCE = ROOT / "scripts" / "illustrations" / "style-reference.webp"
SIZE = (640, 427)
MAX_BYTES = 45_000
TIMEOUT_SECONDS = 600

PROMPT = """Génère UNE image avec l'outil de génération d'images, puis copie le fichier obtenu \
sous le nom page.png dans le dossier courant. Ne fais rien d'autre.

Illustration en paysage, format 1536 x 1024. L'image jointe donne le style à suivre : gravure \
sur bois ancienne sur fond noir pur, hachures fines et parallèles, contours nets, aucun \
dégradé numérique, aucun néon. Traits bleu-vert pétrole (#12353c à #6f8f8a) et contours ivoire \
#f3ead7 ; doré #f0b866 réservé à ce que la scène met en avant (un tiers des traits au plus) ; \
fond noir #000000 uni.
C'est le schéma gravé de la notion, lisible d'un coup d'œil, jamais une métaphore : il montre \
l'agencement réel de ses éléments et la façon dont ils se relient. Ne reprends \
de l'image jointe que sa main : sa composition et ses objets ne valent que pour sa propre page.
Scène : {scene}
Composition : le sujet occupe 85 % de la largeur, centré, les bords se perdent dans le noir.
Interdits : aucun texte, lettre, chiffre, logo, signature ni filigrane. Aucun personnage, aucun \
cadre.
"""


def load_converter():
    """Loads prepare-illustration.py, whose name is not importable.

    Returns:
        The module.
    """
    sys.dont_write_bytecode = True
    path = Path(__file__).with_name("prepare-illustration.py")
    spec = importlib.util.spec_from_file_location("prepare_illustration", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def page_ids():
    """Lists the pages of the site.

    Returns:
        A set of "category", "category/subject" and ".../chapter" identifiers.
    """
    struct = json.loads((ROOT / "structure" / "struct.json").read_text(encoding="utf-8"))
    ids = set()
    for category in struct["categories"]:
        ids.add(category["id"])
        ids.update(f"{category['id']}/{one['id']}" for one in category.get("chapters", []))
        for subject in category.get("subjects", []):
            base = f"{category['id']}/{subject['id']}"
            ids.add(base)
            ids.update(f"{base}/{one['id']}" for one in subject.get("chapters", []))
    return ids


def log(message):
    """Prints a line with its time.

    Args:
        message: a string.
    """
    print(f"{datetime.now():%d/%m %H:%M:%S} {message}", flush=True)


def draw(scene, target, converter):
    """Asks Codex for one image and writes its WebP file.

    Args:
        scene: a sentence describing the picture.
        target: path of the file to write.
        converter: the prepare-illustration module.

    Returns:
        None on success, else a string saying what failed.
    """
    with tempfile.TemporaryDirectory() as folder:
        command = [
            "codex",
            "exec",
            "--skip-git-repo-check",
            "-s",
            "workspace-write",
            "-i",
            str(STYLE_REFERENCE),
            "-",
        ]
        try:
            run = subprocess.run(
                command,
                cwd=folder,
                input=PROMPT.format(scene=scene),
                capture_output=True,
                text=True,
                timeout=TIMEOUT_SECONDS,
            )
        except subprocess.TimeoutExpired:
            return f"Codex n'a pas répondu en {TIMEOUT_SECONDS} s"
        source = Path(folder) / "page.png"
        if run.returncode != 0 or not source.is_file():
            tail = (run.stdout + run.stderr).strip()[-600:]
            return f"aucune image (code {run.returncode}) : {tail}"
        image = Image.open(source).convert("RGB")
        image = image.point(lambda value: 0 if value <= converter.BLACK_FLOOR else value)
        data = converter.encode_within(image.resize(SIZE, Image.LANCZOS), MAX_BYTES)
        if data is None:
            return f"image de plus de {MAX_BYTES} octets à la qualité minimale"
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
    return None


def write_manifest():
    """Writes the identifiers of the pages drawn, which the site reads."""
    drawn = sorted(
        path.relative_to(OUTPUT_DIR).with_suffix("").as_posix()
        for path in OUTPUT_DIR.rglob("*.webp")
    )
    MANIFEST.write_text(json.dumps(drawn, indent=2) + "\n", encoding="utf-8")


def main():
    """Draws the pages still missing, and stops at the first failure."""
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--limit", type=int, help="nombre maximal d'images de ce passage")
    args = parser.parse_args()
    try:
        scenes = json.loads(SCENES.read_text(encoding="utf-8"))
    except (OSError, ValueError) as error:
        sys.exit(f"{SCENES} : illisible ({error})")
    unknown = sorted(set(scenes) - page_ids())
    if unknown:
        sys.exit(f"{SCENES} : pages absentes de struct.json : {', '.join(unknown)}")
    missing = [key for key in scenes if not (OUTPUT_DIR / f"{key}.webp").is_file()]
    converter = load_converter()
    for number, key in enumerate(missing[: args.limit], start=1):
        started = time.monotonic()
        failure = draw(scenes[key], OUTPUT_DIR / f"{key}.webp", converter)
        if failure:
            sys.exit(f"{key} : {failure}")
        write_manifest()
        log(f"{number}/{len(missing)} {key} en {time.monotonic() - started:.0f} s")
    write_manifest()


if __name__ == "__main__":
    main()
