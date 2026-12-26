"""Build a self-contained offline copy of RAVEN using only the standard library."""
from base64 import b64encode
from pathlib import Path
from unicodedata import normalize

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
ASSETS = ROOT / "assets"


def data_url(path: Path, mime: str) -> str:
    return f"data:{mime};base64," + b64encode(path.read_bytes()).decode("ascii")


def build() -> None:
    characters = {
        normalize("NFC", path.stem): path
        for path in (ROOT / "charactor-images").glob("*.png")
    }
    images = {
        "PINION": ASSETS / "pinion.png",
        "PACT": ASSETS / "pact.png",
        "QUARRY": ASSETS / "quarry.png",
        "BALLROOM": ASSETS / "ballroom.png",
        "GOLEM": ASSETS / "gald-eclipse.png",
        "LAVA": ASSETS / "gald-eclipse-lava.png",
        "VAMPIRE": ASSETS / "vesper.png",
        "HORIZONTAL": ASSETS / "sweepCut.png",
        "WLUNGE": ASSETS / "wolf-lunge.png",
        "WSLASH": ASSETS / "wolf-slash.png",
        "WSTEP": ASSETS / "wolf-step.png",
        "CLEAVE": ASSETS / "cleave.png",
        "PISTOL": ASSETS / "aim.png",
        "EVADE": ASSETS / "dodge.png",
        "PUNCH": ASSETS / "punch.png",
        "KICK": ASSETS / "kick.png",
        "FIRE": ASSETS / "awakened.png",
        "THRONE": ASSETS / "throne.png",
        "BG": ASSETS / "bridge.png",
        "GUARD": ASSETS / "guard.png",
        "RISE": ASSETS / "rise.png",
        "DIVE": ASSETS / "dive.png",
        "THRUST": ASSETS / "thrust.png",
        "RAPIER": ASSETS / "rapier.png",
        "CLAW": ASSETS / "claw.png",
        "H": characters["レイブン"],
        "A": ASSETS / "wolf.png",
        "M": characters["モルグラン"],
    }
    for name in ("wolf", "raven", "vesper", "gald", "morglan", "ascended"):
        images["DOWN_" + name.upper()] = ASSETS / f"break-{name}.webp"
    html = (SRC / "template.html").read_text(encoding="utf-8")
    html = html.replace("@SCRIPT", (SRC / "battle.js").read_text(encoding="utf-8"))
    html = html.replace("@STYLES", (SRC / "battle.css").read_text(encoding="utf-8"))
    html = html.replace("@THEME", data_url(ASSETS / "audio/title.mp3", "audio/mpeg"))
    html = html.replace("@SCORE", data_url(ASSETS / "audio/battle.mp3", "audio/mpeg"))
    html = html.replace("@BOSS_TRACK", data_url(ASSETS / "audio/boss.mp3", "audio/mpeg"))
    for track in ("gald", "vesper"):
        html = html.replace("@" + track.upper() + "_TRACK", data_url(ASSETS / "audio" / (track + ".mp3"), "audio/mpeg"))
    for effect in ("steel", "punch", "kick"):
        html = html.replace("@SFX_" + effect.upper(), data_url(ASSETS / "audio" / (effect + ".wav"), "audio/wav"))
    for token, path in images.items():
        if html.count("@" + token) != 1:
            raise ValueError(f"Missing or duplicated image token @{token}")
        html = html.replace("@" + token, data_url(path, "image/" + path.suffix[1:]))
    (ROOT / "index.html").write_text(html, encoding="utf-8")


if __name__ == "__main__":
    build()
