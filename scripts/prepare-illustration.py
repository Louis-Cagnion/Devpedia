#!/usr/bin/env python3
"""Turns a generated engraving into the WebP files the site serves.

Crops to the delivered ratio, flattens the near-black ground to pure black, so that the screen
blend of css/page-art.css leaves no veil, and lowers the quality until the file fits.
"""
import argparse
import io
import sys
from pathlib import Path

from PIL import Image

OUTPUT_DIR = Path(__file__).resolve().parent.parent / "assets" / "illustrations"
# name: (file, width, height, maximum bytes)
OUTPUTS = {
    "bibliotheque": [
        ("bibliotheque.webp", 1280, 672, 150_000),
        ("bibliotheque-640.webp", 640, 336, 50_000),
    ],
    "poste-et-livres": [("poste-et-livres.webp", 640, 400, 45_000)],
}
# Channel values up to this one belong to the ground.
BLACK_FLOOR = 8
QUALITIES = range(82, 29, -4)


def crop_to_ratio(image, width, height, anchor):
    """Cuts the image to the ratio width / height.

    Args:
        image: an RGB image.
        width: positive integer.
        height: positive integer.
        anchor: 0 to 1, share of the excess height removed above.

    Returns:
        The cropped image.
    """
    kept_height = round(image.width * height / width)
    if kept_height <= image.height:
        top = round((image.height - kept_height) * anchor)
        return image.crop((0, top, image.width, top + kept_height))
    kept_width = round(image.height * width / height)
    left = (image.width - kept_width) // 2
    return image.crop((left, 0, left + kept_width, image.height))


def encode_within(image, limit):
    """Encodes the image as WebP at the best quality fitting the limit.

    Args:
        image: an RGB image.
        limit: positive number of bytes.

    Returns:
        The bytes of the file, or None if even the lowest quality is too heavy.
    """
    for quality in QUALITIES:
        buffer = io.BytesIO()
        image.save(buffer, "WEBP", quality=quality, method=6)
        if buffer.tell() <= limit:
            return buffer.getvalue()
    return None


def main():
    """Writes the files of the illustration named on the command line."""
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("name", choices=OUTPUTS)
    parser.add_argument("source", type=Path)
    parser.add_argument("--anchor", type=float, default=0.5)
    args = parser.parse_args()
    if not 0 <= args.anchor <= 1:
        sys.exit(f"--anchor doit être compris entre 0 et 1, reçu {args.anchor}")
    try:
        source = Image.open(args.source).convert("RGB")
    except OSError as error:
        sys.exit(f"{args.source} : image illisible ({error})")
    ground = source.point(lambda value: 0 if value <= BLACK_FLOOR else value)
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    for file_name, width, height, limit in OUTPUTS[args.name]:
        cropped = crop_to_ratio(ground, width, height, args.anchor)
        data = encode_within(cropped.resize((width, height), Image.LANCZOS), limit)
        if data is None:
            sys.exit(f"{file_name} : dépasse {limit} octets même à la qualité minimale")
        (OUTPUT_DIR / file_name).write_bytes(data)
        print(f"{file_name} : {width} x {height}, {len(data)} octets")


if __name__ == "__main__":
    main()
