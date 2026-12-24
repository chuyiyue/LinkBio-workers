#!/usr/bin/env python3
"""Build the self-hosted webfonts in public/fonts/.

This script is manual. npm scripts and CI do not run it.

Needs Python packages: fonttools, brotli.

  python3 -m venv .venv-fonts
  .venv-fonts/bin/pip install fonttools brotli
  .venv-fonts/bin/python scripts/build-fonts.py --src /path/to/font-zips

--src is a directory that contains these release zips (or the extracted files):

  MapleMono-TTF.zip
    https://github.com/subframe7536/maple-font/releases/download/v7.9/MapleMono-TTF.zip
    SIL OFL 1.1. Latin only. Han text falls back to the system font.

  18_NotoSansSC.zip  (or NotoSansSC.zip)
    https://github.com/notofonts/noto-cjk/releases/download/Sans2.004/18_NotoSansSC.zip
    SIL OFL 1.1. Region subset, still far larger than this site ships.

  14_NotoSerifSC.zip  (or NotoSerifSC.zip)
    https://github.com/notofonts/noto-cjk/releases/download/Serif2.003/14_NotoSerifSC.zip
    SIL OFL 1.1.

Output is latin woff2 plus frequency-ordered Han slices (unicode-range).
A page downloads a slice only when it uses a character in that slice.
Characters outside the slices use the system fonts in the CSS stack.
The full CJK fonts are not copied into the repo.
"""

from __future__ import annotations

import argparse
import json
import sys
import zipfile
from io import BytesIO
from pathlib import Path

try:
    from fontTools.subset import Options, Subsetter
    from fontTools.ttLib import TTFont
except ImportError:
    sys.exit("fontTools is required: pip install fonttools brotli")

try:
    import brotli  # noqa: F401
except ImportError:
    sys.exit("brotli is required for woff2: pip install brotli")

ROOT = Path(__file__).resolve().parents[1]
HAN_LIST = ROOT / "scripts" / "font-data" / "common-han.txt"
SLICE = 100

# A short public-page sample used only to estimate what a browser would fetch.
SAMPLE = (
    "LinkBio Projects GitHub "
    "做独立产品与开源工具。这里记录正在维护的项目、网站和源码。"
    "当前重点是个人主页、数据备份，以及一套可切换的主题。"
    "已弃用的仓库会标出来。欢迎通过网站或 GitHub 了解更多。"
)

LATIN_SPANS = [
    (0x0000, 0x00FF),
    (0x0100, 0x024F),
    (0x02B0, 0x02FF),
    (0x2000, 0x206F),
    (0x2070, 0x209F),
    (0x20A0, 0x20CF),
    (0x2100, 0x214F),
    (0x2190, 0x21FF),
    (0x2200, 0x22FF),
    (0x25A0, 0x25FF),
    (0xFB00, 0xFB06),
]
PUNCT_SPANS = [
    (0x3000, 0x303F),
    (0xFF00, 0xFFEF),
]


def span_set(spans: list[tuple[int, int]]) -> set[int]:
    out: set[int] = set()
    for start, end in spans:
        out.update(range(start, end + 1))
    return out


def read_han() -> list[str]:
    chars: list[str] = []
    seen: set[str] = set()
    for line in HAN_LIST.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        ch = line[0]
        if ch in seen:
            continue
        seen.add(ch)
        chars.append(ch)
    if len(chars) < 1000:
        sys.exit(f"{HAN_LIST} has too few characters")
    return chars


def find_member(names: list[str], suffix: str) -> str:
    hits = [name for name in names if name.endswith(suffix) and not name.endswith("/")]
    if not hits:
        sys.exit(f"missing {suffix}")
    hits.sort(key=len)
    return hits[0]


def load_zips(src: Path) -> list[dict[str, bytes]]:
    zips = sorted(src.glob("*.zip"))
    if not zips:
        sys.exit(f"no zip files in {src}")
    loaded: list[dict[str, bytes]] = []
    for path in zips:
        files: dict[str, bytes] = {}
        with zipfile.ZipFile(path) as zf:
            for info in zf.infolist():
                if info.is_dir():
                    continue
                files[info.filename.replace("\\", "/")] = zf.read(info)
        loaded.append(files)
    return loaded


def zip_with(packs: list[dict[str, bytes]], suffix: str) -> dict[str, bytes]:
    for files in packs:
        if any(name.endswith(suffix) for name in files):
            return files
    sys.exit(f"no zip contains {suffix}")


def pick(files: dict[str, bytes], suffix: str) -> bytes:
    return files[find_member(list(files), suffix)]


def pick_license(files: dict[str, bytes]) -> bytes:
    for name, data in files.items():
        base = Path(name).name.upper()
        if base in {"LICENSE", "LICENSE.TXT", "OFL.TXT"}:
            return data
    sys.exit("license file not found in font zip")


def cmap_of(data: bytes) -> set[int]:
    font = TTFont(BytesIO(data), lazy=True)
    try:
        cmap = font.getBestCmap() or {}
        return set(cmap)
    finally:
        font.close()


def unicode_range(codes: list[int]) -> str:
    if not codes:
        return ""
    codes = sorted(set(codes))
    parts: list[str] = []
    start = prev = codes[0]
    for code in codes[1:]:
        if code == prev + 1:
            prev = code
            continue
        parts.append(fmt_range(start, prev))
        start = prev = code
    parts.append(fmt_range(start, prev))
    return ", ".join(parts)


def fmt_range(start: int, end: int) -> str:
    if start == end:
        return f"U+{start:04X}"
    return f"U+{start:04X}-{end:04X}"


def subset_woff2(data: bytes, codes: set[int], layout: list[str]) -> tuple[bytes, list[int]]:
    font = TTFont(BytesIO(data))
    options = Options()
    options.layout_features = layout
    options.hinting = True
    options.desubroutinize = False
    options.flavor = "woff2"
    options.notdef_outline = True
    options.recommended_glyphs = False
    options.recalc_bounds = True
    options.recalc_timestamp = False
    subsetter = Subsetter(options=options)
    subsetter.populate(unicodes=codes)
    subsetter.subset(font)
    kept = sorted(code for code in (font.getBestCmap() or {}) if code in codes)
    buf = BytesIO()
    font.flavor = "woff2"
    font.save(buf)
    font.close()
    return buf.getvalue(), kept


def face_css(family: str, weight: int, style: str, filename: str, codes: list[int]) -> str:
    return "\n".join(
        [
            "@font-face {",
            f'  font-family: "{family}";',
            f"  font-style: {style};",
            f"  font-weight: {weight};",
            "  font-display: swap;",
            f'  src: url("/fonts/{filename}") format("woff2");',
            f"  unicode-range: {unicode_range(codes)};",
            "}",
            "",
        ]
    )


def main() -> None:
    parser = argparse.ArgumentParser(description="Build public/fonts webfonts")
    parser.add_argument("--src", type=Path, required=True, help="Directory of upstream font zips")
    parser.add_argument("--out", type=Path, default=ROOT / "public" / "fonts")
    args = parser.parse_args()

    out: Path = args.out
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob("*.woff2"):
        old.unlink()

    packs = load_zips(args.src)
    maple_zip = zip_with(packs, "MapleMono-Regular.ttf")
    sans_zip = zip_with(packs, "NotoSansSC-Regular.otf")
    serif_zip = zip_with(packs, "NotoSerifSC-Regular.otf")
    maple = {
        (400, "normal"): pick(maple_zip, "MapleMono-Regular.ttf"),
        (700, "normal"): pick(maple_zip, "MapleMono-Bold.ttf"),
        (400, "italic"): pick(maple_zip, "MapleMono-Italic.ttf"),
        (700, "italic"): pick(maple_zip, "MapleMono-BoldItalic.ttf"),
    }
    sans = {
        400: pick(sans_zip, "NotoSansSC-Regular.otf"),
        700: pick(sans_zip, "NotoSansSC-Bold.otf"),
    }
    serif = {
        400: pick(serif_zip, "NotoSerifSC-Regular.otf"),
        700: pick(serif_zip, "NotoSerifSC-Bold.otf"),
    }
    (out / "OFL-MapleMono.txt").write_bytes(pick_license(maple_zip))
    (out / "OFL-NotoSansSC.txt").write_bytes(pick_license(sans_zip))
    (out / "OFL-NotoSerifSC.txt").write_bytes(pick_license(serif_zip))
    del packs, maple_zip, sans_zip, serif_zip

    latin_req = span_set(LATIN_SPANS)
    punct_req = span_set(PUNCT_SPANS) - latin_req
    han_chars = read_han()
    sans_cmap = cmap_of(sans[400])
    han_codes = [ord(ch) for ch in han_chars if ord(ch) in sans_cmap and ord(ch) not in latin_req]
    slices = [han_codes[i : i + SLICE] for i in range(0, len(han_codes), SLICE)]

    css: list[str] = [
        "/* Generated by scripts/build-fonts.py. Do not edit by hand. */",
        "/* CI does not regenerate this file. */",
        "",
    ]
    manifest_files: list[dict[str, object]] = []
    coverage: list[dict[str, object]] = []

    def emit(family: str, weight: int, style: str, filename: str, source: bytes, requested: set[int], layout: list[str]) -> None:
        payload, kept = subset_woff2(source, requested, layout)
        if not kept:
            print(f"skip empty {filename}", flush=True)
            return
        (out / filename).write_bytes(payload)
        css.append(face_css(family, weight, style, filename, kept))
        manifest_files.append(
            {"file": filename, "bytes": len(payload), "glyphs": len(kept), "weight": weight, "style": style, "family": family}
        )
        coverage.append({"file": filename, "weight": weight, "style": style, "family": family, "codes": kept})
        print(f"{filename} {len(payload)/1024:.1f} KB {len(kept)} glyphs", flush=True)

    latin_layout = ["kern", "liga", "calt"]
    han_layout = ["kern"]
    for (weight, style), data in maple.items():
        present = latin_req & cmap_of(data)
        suffix = "" if style == "normal" else "-italic"
        emit("Maple Mono", weight, style, f"maple-{weight}{suffix}.woff2", data, present, latin_layout)

    for weight, data in sans.items():
        present_latin = latin_req & cmap_of(data)
        present_punct = punct_req & cmap_of(data)
        emit("LB Sans", weight, "normal", f"lb-sans-{weight}-latin.woff2", data, present_latin, latin_layout)
        emit("LB Sans", weight, "normal", f"lb-sans-{weight}-punct.woff2", data, present_punct, han_layout)
        for index, chunk in enumerate(slices):
            emit(
                "LB Sans",
                weight,
                "normal",
                f"lb-sans-{weight}-{index:03d}.woff2",
                data,
                set(chunk),
                han_layout,
            )

    serif_cmap = cmap_of(serif[400])
    for weight, data in serif.items():
        present_latin = latin_req & cmap_of(data)
        present_punct = punct_req & cmap_of(data)
        emit("LB Serif", weight, "normal", f"lb-serif-{weight}-latin.woff2", data, present_latin, latin_layout)
        emit("LB Serif", weight, "normal", f"lb-serif-{weight}-punct.woff2", data, present_punct, han_layout)
        for index, chunk in enumerate(slices):
            have = [code for code in chunk if code in serif_cmap]
            emit(
                "LB Serif",
                weight,
                "normal",
                f"lb-serif-{weight}-{index:03d}.woff2",
                data,
                set(have),
                han_layout,
            )

    combined = "\n".join(css)
    families = {
        "maple.css": "Maple Mono",
        "sans.css": "LB Sans",
        "serif.css": "LB Serif",
    }
    # Split so a page only downloads the family it actually uses.
    faces = [part for part in combined.split("@font-face") if "font-family:" in part]
    header = "/* Generated by scripts/build-fonts.py. Do not edit by hand. */\n/* CI does not regenerate this file. */\n"
    for filename, family in families.items():
        body = [header]
        for face in faces:
            if f'font-family: "{family}"' in face:
                body.append("@font-face" + face)
                if not face.endswith("\n"):
                    body.append("\n")
        (out / filename).write_text("".join(body), encoding="utf-8")
    stale = out / "fonts.css"
    if stale.exists():
        stale.unlink()

    sample_codes = {ord(ch) for ch in SAMPLE}
    typical = []
    for item in coverage:
        if item["weight"] not in (400, 700) or item["style"] != "normal":
            continue
        if item["family"] not in {"LB Sans", "LB Serif"}:
            continue
        if sample_codes.intersection(item["codes"]):
            typical.append(item["file"])
    # Maple is the mono choice; count it separately for a Latin-only page.
    maple_files = [item["file"] for item in coverage if item["family"] == "Maple Mono" and item["weight"] == 400 and item["style"] == "normal"]

    def total_of(names: list[str]) -> int:
        sizes = {item["file"]: int(item["bytes"]) for item in manifest_files}
        return sum(sizes[name] for name in names if name in sizes)

    sans_typical = [name for name in typical if name.startswith("lb-sans-")]
    serif_typical = [name for name in typical if name.startswith("lb-serif-")]
    summary = {
        "sliceSize": SLICE,
        "hanCharacters": len(han_codes),
        "hanSlices": len(slices),
        "fileCount": len(manifest_files),
        "totalBytes": sum(int(item["bytes"]) for item in manifest_files),
        "cssBytes": sum((out / name).stat().st_size for name in families),
        "typicalSample": SAMPLE,
        "typicalSansFiles": sans_typical,
        "typicalSansBytes": total_of(sans_typical),
        "typicalSerifBytes": total_of(serif_typical),
        "mapleRegularBytes": total_of(maple_files),
        "files": [{k: v for k, v in item.items()} for item in manifest_files],
    }
    (out / "manifest.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    mb = summary["totalBytes"] / 1024 / 1024
    print(
        f"DONE files={summary['fileCount']} total={summary['totalBytes']/1024:.1f} KB ({mb:.2f} MB) "
        f"sample sans={summary['typicalSansBytes']/1024:.1f} KB serif={summary['typicalSerifBytes']/1024:.1f} KB "
        f"maple400={summary['mapleRegularBytes']/1024:.1f} KB",
        flush=True,
    )


if __name__ == "__main__":
    main()
