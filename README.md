# yui-clipper-render

Repo privat untuk render klip yui-clipper-skills (Remotion, vertikal
1080x1920) lewat GitHub Actions, agar lebih cepat dari render lokal.
Privat karena materi campaign adalah footage brand.

## Cara pakai (untuk Yui)

1. Buat file `jobs/<nama>/job.json` berisi `clipUrl` (URL unduhan
   langsung materi; untuk Google Drive publik pakai
   `https://drive.google.com/uc?export=download&id=<FILE_ID>`),
   `musicUrl` (opsional), `config` (config template), dan `words`
   (timing kata). Contoh: `jobs/contoh/job.example.json`.
2. Push file itu (satu commit). Workflow `render.yml` otomatis jalan.
3. Hasilnya muncul sebagai `outputs/<nama>.mp4` di repo ini (di-commit
   balik oleh workflow) dan sebagai artifact `klip-<nama>` (14 hari).
4. Ambil hasil lewat konektor GitHub (`get_file_contents` path
   `outputs/<nama>.mp4`) atau unduh artifact dari tab Actions.

## Catatan

- Menit Actions repo privat gratis 2.000 menit/bulan; satu klip
  25-45 detik memakai beberapa menit termasuk install.
- Materi tidak di-push sebagai binary (snapshot push hanya UTF-8);
  workflow mengunduhnya dari URL di job.json.
- Font Inter + Playfair Display diunduh workflow dari repo google/fonts.
- Jangan jadikan repo ini publik: materi dan hasil campaign brand
  tidak boleh terbuka.
