"""Convert the source PNGs embedded by build.py to WebP. Requires cwebp.

Run this after adding or changing a PNG, then run build.py. Unchanged images are
skipped. Pass --force to convert everything again.
"""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import json
import subprocess
import sys

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.dont_write_bytecode = True
import build  # noqa: E402

# The two white-backed portraits also require Pillow for matte removal.
# Saturated fine detail (lava, stained glass) loses color at q95 with 4:2:0 chroma.
# Near-lossless also shifts alpha, so it is only for the opaque backgrounds.
LOSSLESS = {"H", "M", "GOLEM", "LAVA", "FIRE"}
NEAR_LOSSLESS = {"QUARRY", "BALLROOM", "THRONE"}
LOSSY_OPTIONS = ["-q", "95", "-alpha_q", "100", "-sharp_yuv", "-m", "6"]
LOSSLESS_OPTIONS = ["-lossless", "-m", "4"]
NEAR_LOSSLESS_OPTIONS = ["-near_lossless", "60", "-m", "4"]


def options_for(token: str) -> list[str]:
    if token in LOSSLESS:
        return LOSSLESS_OPTIONS
    return NEAR_LOSSLESS_OPTIONS if token in NEAR_LOSSLESS else LOSSY_OPTIONS


def main() -> None:
    build.WEBP.mkdir(exist_ok=True)
    old = {} if "--force" in sys.argv[1:] else build.load_manifest()
    manifest, jobs = {}, []
    for token, source in build.image_sources().items():
        if source.suffix != ".png":
            continue
        options = options_for(token)
        target = build.webp_path(token)
        entry = {"source": build.digest(source), "options": " ".join(options)}
        if token in ("H", "M"):
            entry["matte"] = 1
        manifest[target.name] = entry
        if old.get(target.name) != entry or not target.exists():
            jobs.append((source, target, options))

    def convert(job) -> None:
        source, target, options = job
        if target.stem in ("h", "m"):
            from PIL import Image, ImageChops
            image = Image.open(source).convert("RGB")
            r, g, b = image.split()
            minimum = ImageChops.darker(ImageChops.darker(r, g), b)
            image.putalpha(minimum.point(lambda v: (252 - v) * 3))
            image.save(target, lossless=True, method=4)
        else:
            subprocess.run(
                ["cwebp", "-quiet", *options, str(source), "-o", str(target)], check=True
            )
        print(f"{target.name}: {source.stat().st_size:,} -> {target.stat().st_size:,}")

    with ThreadPoolExecutor(max_workers=2) as pool:
        list(pool.map(convert, jobs))
    # Written last, so an interrupted run is converted again.
    build.MANIFEST.write_text(json.dumps(manifest, indent=2, sort_keys=True) + "\n")
    print(f"{len(jobs)} converted, {len(manifest) - len(jobs)} unchanged")


if __name__ == "__main__":
    main()
