# Twibbon Frame Templates — Pra Hall of Fame 2026

Letakkan tiga file template Twibbon resmi di folder ini:

- `frame-01.png`
- `frame-02.png`
- `frame-03.png`

## Persyaratan Aset Frame

1. **Format:** PNG RGBA dengan transparansi alpha sungguhan (bukan gambar checkerboard yang menyatu).
2. **Resolusi:** Tepat `1080 × 1920 px` (portrait rasio `9:16`).
3. **Area Foto:** Area tempat foto pengguna muncul harus transparan; artwork (logo, teks, ornamen) tetap opaque di layer depan.
4. **Ukuran File (Saran):** Maksimal sekitar 3 MB per frame agar loading tetap cepat di jaringan seluler.

## Cara Mengganti atau Memperbarui Template

1. Salin file PNG final ke folder ini (`frame-01.png`, `frame-02.png`, `frame-03.png`).
2. Jalankan validasi sebelum publish:
   ```bash
   node scripts/validate-frames.mjs
   ```
3. Jika mengganti file yang sudah pernah dipublikasikan, tambahkan query versi di `config/frames.json` (contoh: `./assets/frames/frame-01.png?v=2`) untuk mencegah cache browser lama.
4. Tidak perlu mengubah kode editor atau logika aplikasi.

Jika salah satu file belum tersedia, rusak, salah resolusi, atau tidak memiliki transparansi alpha, slot frame terkait akan otomatis ditandai sebagai **Template belum tersedia** dan tidak dapat dipilih oleh pengguna.
