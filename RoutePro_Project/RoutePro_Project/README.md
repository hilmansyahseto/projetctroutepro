# RoutePro — Proyek Modular

## Cara paling mudah menjalankan aplikasi
1. Download `RoutePro.html` dari lampiran ChatGPT.
2. Simpan di komputer Windows.
3. Klik dua kali file tersebut atau klik kanan → Open with → Google Chrome.
4. Pastikan komputer terhubung ke internet agar peta, routing, dan pustaka Excel dari CDN dapat dimuat.

## Cara membangun ulang dari kode modular
1. Ekstrak ZIP proyek ini.
2. Instal Python 3 jika belum tersedia.
3. Buka Command Prompt pada folder proyek.
4. Jalankan: `python build.py`
5. Hasilnya ada di `dist/RoutePro.html`.

## Struktur proyek
- `index.template.html`: struktur tampilan aplikasi.
- `src/styles/routepro.css`: gaya tampilan.
- `src/js/`: 10 bagian JavaScript sesuai fungsi aplikasi.
- `dist/RoutePro.html`: hasil build satu file.
- `legacy/RoutePro_Lama.html`: file sumber asli untuk pembanding.
- `docs/`: peta modul dan daftar pengujian.
- `.github/workflows/build.yml`: build otomatis saat kode di-push ke GitHub.

## Catatan penting
- Pemisahan ini sengaja mempertahankan kode dan algoritma lama terlebih dahulu agar risiko perubahan perilaku lebih kecil. Ini belum merupakan penulisan ulang algoritma atau perbaikan seluruh bug.
- Data LocalStorage menggunakan key lama dari aplikasi sumber. Jangan hapus data browser. Lakukan Backup JSON dari aplikasi sebelum uji migrasi.
- HTML tetap memuat pustaka peta, routing, dan Excel dari CDN; jadi file tunggal ini tetap membutuhkan internet untuk fitur-fitur tersebut.
- Jalankan checklist di `docs/TEST_CHECKLIST.md` dengan data contoh terlebih dahulu sebelum digunakan untuk operasional.
