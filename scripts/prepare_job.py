#!/usr/bin/env python3
"""Siapkan satu job render: unduh clip/musik/font, tulis config+words.

Format jobs/<nama>/job.json:
{
  "clipUrl": "https://.../materi.mp4",        // wajib, URL unduhan langsung
  "musicUrl": "https://.../musik.mp3",          // opsional
  "config": { ...config template... },          // wajib
  "words": [{"w": "kata", "t": 0.13}, ...]      // wajib (boleh [])
}
Untuk file Google Drive publik, pakai bentuk:
https://drive.google.com/uc?export=download&id=<FILE_ID>
"""
import json
import pathlib
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent

FONTS = {
    "Inter.ttf": "https://github.com/google/fonts/raw/main/ofl/inter/Inter%5Bopsz%2Cwght%5D.ttf",
    "PlayfairDisplay.ttf": "https://github.com/google/fonts/raw/main/ofl/playfairdisplay/PlayfairDisplay%5Bwght%5D.ttf",
    "PlayfairDisplay-Italic.ttf": "https://github.com/google/fonts/raw/main/ofl/playfairdisplay/PlayfairDisplay-Italic%5Bwght%5D.ttf",
}


def download(url: str, dest: pathlib.Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        ["curl", "-fL", "--retry", "3", "-o", str(dest), url],
        check=True,
    )
    if dest.stat().st_size == 0:
        raise SystemExit(f"Unduhan kosong: {url}")


def main() -> None:
    name = sys.argv[1]
    job = json.loads((ROOT / "jobs" / name / "job.json").read_text())

    download(job["clipUrl"], ROOT / "public" / "clip.mp4")
    if job.get("musicUrl"):
        download(job["musicUrl"], ROOT / "public" / "music.mp3")
    else:
        # Template selalu memuat music.mp3; buat trek senyap bila job
        # tidak menyediakan musik agar render tidak gagal.
        dest = ROOT / "public" / "music.mp3"
        dest.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(
            ["ffmpeg", "-y", "-f", "lavfi", "-i",
             "anullsrc=r=44100:cl=stereo", "-t", "60",
             "-codec:a", "libmp3lame", str(dest)],
            check=True, capture_output=True,
        )
    for filename, url in FONTS.items():
        dest = ROOT / "public" / "fonts" / filename
        if not dest.exists():
            download(url, dest)

    (ROOT / "src" / "config.json").write_text(json.dumps(job["config"]))
    (ROOT / "src" / "words.json").write_text(json.dumps(job.get("words", [])))
    print(f"Job {name} siap dirender.")


if __name__ == "__main__":
    main()
