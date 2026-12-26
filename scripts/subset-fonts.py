#!/usr/bin/env python3
"""Cuts Source Serif 4 down to what the site shows, into assets/fonts/.

To run when tests/fonts.test.js reports a missing character; raise REVISION first, then carry
the new file names to css/base.css. The originals are the two files
"SourceSerif4Variable-{Roman,Italic}-4.005.woff2" of the git history of assets/fonts/, or of
Adobe's release 4.005R (https://github.com/adobe-fonts/source-serif/releases). The result is
renamed: "Source" is a Reserved Font Name of its licence (OFL), which a subset may not carry.
Needs fonttools and brotli, in a throwaway virtual environment.

Usage: subset-fonts.py <folder of the two original files>
"""
import io
import re
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parent.parent
UPSTREAM = "4.005"
REVISION = 1
# The site uses no weight below 400: the outlines of 200 to 399 are dropped.
WEIGHTS = (400, 900)
# Kept whether the site uses them today or not: Latin-1, common punctuation, arrows and signs.
# Each character added weighs on the first screen of a slow phone.
ALWAYS = (
    "20-7e,a0-ff,152-153,178,2013-2014,2018-201a,201c-201e,2022,2026,202f,2039-203a,20ac,2122,"
    "2190-2193,2212,2264-2265"
)
# The same files as tests/fonts.test.js reads.
SITE_FILES = (
    "index.html",
    "manifest.json",
    "structure/*.json",
    "js/**/*.js",
    "css/**/*.css",
    "content*/**/*.md",
)
# Copyright, trademark, people and licence records of the name table, left as they are.
LEGAL_NAMES = {0, 7, 8, 9, 11, 12, 13, 14}


def parse_ranges(ranges):
    """Reads "20-7e,a0" into code points.

    Args:
        ranges: hexadecimal code points and ranges, separated by commas.

    Returns:
        The set of code points.
    """
    points = set()
    for part in ranges.split(","):
        first, _, last = part.partition("-")
        points.update(range(int(first, 16), int(last or first, 16) + 1))
    return points


def site_characters():
    """Collects the characters of the site, in both cases (some headings are set in capitals).

    Returns:
        The set of code points.
    """
    text = "".join(
        path.read_text(encoding="utf-8")
        for pattern in SITE_FILES
        for path in ROOT.glob(pattern)
    )
    # Numeric character references of the content and escapes of the scripts.
    text += "".join(
        chr(int(number[1:], 16) if number.startswith("x") else int(number))
        for number in re.findall(r"&#(x[0-9a-fA-F]+|\d+);", text)
    )
    escapes = re.findall(r"\\u([0-9a-fA-F]{4})", text)
    text += "".join(chr(int(number, 16)) for number in escapes)
    used = "".join(set(text))
    return {ord(character) for character in used + used.upper()}


def rename(font):
    """Takes the reserved name out of the names a user sees.

    Args:
        font: a TTFont with its name table.
    """
    for record in font["name"].names:
        if record.nameID in LEGAL_NAMES:
            continue
        name = record.toUnicode()
        record.string = re.sub(r"Source( ?)Serif", r"Devpedia\1Serif", name)


def cut(source, points):
    """Subsets one variable font and limits its weights.

    Args:
        source: path of an original WOFF2 file.
        points: set of code points to keep, those the font lacks ignored.

    Returns:
        The content of the new WOFF2 file, as bytes.
    """
    font = TTFont(source)
    options = subset.Options()
    # The default figures are tabular already: css/ asking for them needs no extra feature.
    options.name_IDs = ["*"]
    options.notdef_outline = True
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=points)
    subsetter.subset(font)
    # The instancer needs a font read back from a plain file.
    plain = io.BytesIO()
    font.flavor = None
    font.save(plain)
    plain.seek(0)
    font = instancer.instantiateVariableFont(TTFont(plain), {"wght": WEIGHTS})
    rename(font)
    font.flavor = "woff2"
    result = io.BytesIO()
    font.save(result)
    return result.getvalue()


def main():
    if len(sys.argv) != 2:
        sys.exit("usage: subset-fonts.py <folder of the two original files>")
    folder = Path(sys.argv[1])
    points = parse_ranges(ALWAYS) | site_characters()
    for style in ("Roman", "Italic"):
        source = folder / f"SourceSerif4Variable-{style}-{UPSTREAM}.woff2"
        if not source.is_file():
            sys.exit(f"original font not found: {source}")
        target = ROOT / "assets/fonts" / f"DevpediaSerif-{style}-{UPSTREAM}-{REVISION}.woff2"
        target.write_bytes(cut(source, points))
        print(f"{target.relative_to(ROOT)}: {target.stat().st_size} bytes")


if __name__ == "__main__":
    main()
