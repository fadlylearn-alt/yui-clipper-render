#!/usr/bin/env python3
"""Siapkan satu job render: unduh materi/musik/font, tulis config+words.

Format jobs/<nama>/job.json — dua bentuk materi:

1. clipUrl tunggal (format lama, tetap didukung):
{
  "clipUrl": "https://.../materi.mp4",
  "musicUrl": "https://.../musik.mp3",          // opsional
  "config": { ...config template... },
  "words": [{"w": "kata", "t": 0.13}, ...]
}

2. segments (montase beberapa video/foto, dimontase ffmpeg di sini
   sebelum render Remotion):
{
  "segments": [
    {"type": "video", "url": "https://.../pembuka.mp4",
     "start": 0, "duration": 4, "mute": true,
     "text": {"lines": ["baris satu", "baris dua"], "position": "top"}},
    {"type": "video", "url": "https://.../isi.mp4",
     "start": 12.5, "duration": 25},
    {"type": "photo", "url": "https://.../foto.jpg", "duration": 5,
     "zoom": true,
     "text": {"lines": ["CTA akhir"], "position": "bottom"}},
    {"type": "photo", "url": "https://.../foto2.jpg", "duration": 5,
     "zoom": true,
     "text": {"lines": ["CTA akhir"], "position": "bottom"}}
  ],
  "musicUrl": "https://.../musik.mp3",
  "config": { ... },
  "words": [ ... timing sesuai timeline montase ... ]
}

Semua segmen dinormalisasi 1080x1920 30fps (crop cover), audio
44100Hz stereo (segmen mute/foto = senyap), lalu di-concat menjadi
public/clip.mp4. Foto diberi efek zoom pelan (JJ) bila "zoom": true.
Teks per segmen dibakar drawtext (font Inter, kotak gelap) agar teks
wajib campaign terbaca penuh selama segmennya tampil.

Untuk file Google Drive publik, pakai bentuk:
https://drive.google.com/uc?export=download&id=<FILE_ID>
"""
import json
import pathlib
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
W, H, FPS = 1080, 1920, 30

FONTS = {
    "Inter.ttf": "https://github.com/google/fonts/raw/main/ofl/inter/Inter%5Bopsz%2Cwght%5D.ttf",
    "PlayfairDisplay.ttf": "https://github.com/google/fonts/raw/main/ofl/playfairdisplay/PlayfairDisplay%5Bwght%5D.ttf",
    "PlayfairDisplay-Italic.ttf": "https://github.com/google/fonts/raw/main/ofl/playfairdisplay/PlayfairDisplay-Italic%5Bwght%5D.ttf",
}


def download(url: str, dest: pathlib.Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        ["curl", "-fL", "--retry", "5", "--retry-delay", "10",
         "-o", str(dest), url],
        check=True,
    )
    if dest.stat().st_size == 0:
        raise SystemExit(f"Unduhan kosong: {url}")


def probe(path: pathlib.Path) -> dict:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries",
         "stream=codec_type,width,height", "-show_entries",
         "format=duration", "-of", "json", str(path)],
        check=True, capture_output=True, text=True,
    ).stdout
    return json.loads(out)


def drawtext(seg: dict, idx: int, workdir: pathlib.Path) -> str:
    text = seg.get("text")
    if not text or not text.get("lines"):
        return ""
    txt = workdir / f"text{idx}.txt"
    txt.write_text("\n".join(text["lines"]))
    font = ROOT / "public" / "fonts" / "Inter.ttf"
    size = int(text.get("fontSize", 54))
    if H < 1000:
        size = min(size, 40)
    y = ("170" if H >= 1000 else "24") if text.get("position", "top") == "top" else ("h-text_h-430" if H >= 1000 else "h-text_h-24")
    return (
        f",drawtext=fontfile='{font}':textfile='{txt}'"
        f":fontsize={size}:fontcolor=white:line_spacing=14"
        f":box=1:boxcolor=black@0.55:boxborderw=26"
        f":x=(w-text_w)/2:y={y}"
    )


def montage(segments: list, canvas=None) -> None:
    global W, H
    if canvas:
        W, H = int(canvas[0]), int(canvas[1])
    workdir = ROOT / "public" / "segments"
    workdir.mkdir(parents=True, exist_ok=True)
    inputs: list[str] = []
    filters: list[str] = []
    concat_in = ""
    input_idx = 0

    for i, seg in enumerate(segments):
        ext = ".jpg" if seg.get("type") == "photo" else ".mp4"
        if seg.get("file"):
            # File segmen ikut ter-upload ke repo (path relatif root repo),
            # untuk materi tanpa URL unduhan langsung.
            src = ROOT / seg["file"]
            if not src.exists():
                raise SystemExit(f"File segmen tidak ada di repo: {seg['file']}")
        else:
            src = workdir / f"seg{i}{ext}"
            download(seg["url"], src)
        dur = float(seg["duration"])
        start = float(seg.get("start", 0))
        text_fx = drawtext(seg, i, workdir)

        if seg.get("type") == "photo":
            # Satu frame saja: zoompan d= menghasilkan dur*FPS frame dari
            # frame tunggal itu. Input -loop akan melipatgandakannya.
            inputs += ["-i", str(src)]
            zoom = (
                f"scale={W*2}:{H*2}:force_original_aspect_ratio=increase,"
                f"crop={W*2}:{H*2},"
                f"zoompan=z='min(1+0.0016*on,1.28)':d={int(dur*FPS)}"
                f":x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'"
                f":s={W}x{H}:fps={FPS},trim=end={dur},setpts=PTS-STARTPTS"
                if seg.get("zoom", True)
                else f"loop=loop=-1:size=1:start=0,"
                     f"scale={W}:{H}:force_original_aspect_ratio=increase,"
                     f"crop={W}:{H},fps={FPS},trim=end={dur},"
                     f"setpts=PTS-STARTPTS"
            )
            filters.append(
                f"[{input_idx}:v]{zoom},setsar=1,format=yuv420p{text_fx}[v{i}]"
            )
            input_idx += 1
            inputs += ["-f", "lavfi", "-t", str(dur),
                       "-i", "anullsrc=r=44100:cl=stereo"]
            filters.append(f"[{input_idx}:a]atrim=0:{dur},asetpts=PTS-STARTPTS[a{i}]")
            input_idx += 1
        else:
            info = probe(src)
            has_audio = any(
                s.get("codec_type") == "audio" for s in info.get("streams", [])
            )
            # Input seeking (-ss sebelum -i) agar ffmpeg tidak men-decode
            # materi HEVC dari awal hanya untuk membuang bagian sebelum
            # start; trim filter saja bisa tersendat di batas segmen.
            inputs += ["-ss", str(start), "-t", str(dur), "-i", str(src)]
            filters.append(
                f"[{input_idx}:v]trim=start=0:end={dur},"
                f"setpts=PTS-STARTPTS,"
                f"scale={W}:{H}:force_original_aspect_ratio=increase,"
                f"crop={W}:{H}:x='(iw-ow)*{float(seg.get('cropX', 0.5))}':y='(ih-oh)/2',"
                f"fps={FPS},setsar=1,format=yuv420p{text_fx}[v{i}]"
            )
            if has_audio:
                vol = "0" if seg.get("mute") else "1"
                filters.append(
                    f"[{input_idx}:a]atrim=start=0:end={dur},"
                    f"asetpts=PTS-STARTPTS,aresample=44100,"
                    f"aformat=channel_layouts=stereo,volume={vol},"
                    f"apad,atrim=0:{dur}[a{i}]"
                )
                input_idx += 1
            else:
                input_idx += 1
                inputs += ["-f", "lavfi", "-t", str(dur),
                           "-i", "anullsrc=r=44100:cl=stereo"]
                filters.append(
                    f"[{input_idx}:a]atrim=0:{dur},asetpts=PTS-STARTPTS[a{i}]"
                )
                input_idx += 1
        concat_in += f"[v{i}][a{i}]"

    filters.append(f"{concat_in}concat=n={len(segments)}:v=1:a=1[vout][aout]")
    dest = ROOT / "public" / "clip.mp4"
    subprocess.run(
        ["ffmpeg", "-y", *inputs,
         "-filter_complex", ";".join(filters),
         "-map", "[vout]", "-map", "[aout]",
         "-c:v", "libx264", "-preset", "veryfast", "-crf", "18",
         "-r", str(FPS), "-c:a", "aac", "-b:a", "192k",
         "-movflags", "+faststart", str(dest)],
        check=True,
    )
    print(f"Montase {len(segments)} segmen selesai: {dest}")


def main() -> None:
    name = sys.argv[1]
    job = json.loads((ROOT / "jobs" / name / "job.json").read_text())

    # Font dulu: drawtext montase membutuhkannya.
    for filename, url in FONTS.items():
        dest = ROOT / "public" / "fonts" / filename
        if not dest.exists():
            download(url, dest)

    if job.get("segments"):
        montage(job["segments"], job.get("canvas"))
    else:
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

    (ROOT / "src" / "config.json").write_text(json.dumps(job["config"]))
    (ROOT / "src" / "words.json").write_text(json.dumps(job.get("words", [])))
    print(f"Job {name} siap dirender.")


if __name__ == "__main__":
    main()
