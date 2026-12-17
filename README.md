# PRA HALL OF FAME 2026 — TWIBBON STUDIO

Microsite generator Twibbon resmi untuk **DANASTRA — Pra Hall of Fame 2026** dengan identitas program **DANASTRA HALL OF FAME 2027** (*SATU AKSI, RAIH PRESTASI*) dan akun kampanye **@dgc.isfun**.

## Fitur Utama

- **Alur 3 Langkah Terpisah (Wizard):**
  1. **Step 01 — Pilih Frame (`#/`):** Langsung menampilkan 3 pilihan frame 9:16 tanpa splash screen atau login. Mendukung keyboard radio navigation, preview pembesaran (lightbox), serta placeholder otomatis jika file frame belum tersedia.
  2. **Step 02 — Upload & Atur Foto (`#/edit`):** Upload lokal JPG/JPEG/PNG/WebP (maks. 10 MB) dengan validasi magic bytes & decode aktual, orientasi EXIF aman tanpa rotasi ganda, drag pointer/sentuh, pinch-to-zoom, slider zoom (`50%–300%`), rotasi (`-180°` hingga `+180°` + tombol `±90°`), tombol arah presisi, reset posisi, coverage guard otomatis, serta ekspor PNG HD tepat **1080 × 1920 px** tanpa watermark/UI tambahan.
  3. **Step 03 — Bagikan (`#/share`):** Menampilkan preview hasil akhir 9:16, ajakan Instagram Story dengan highlight **@dgc.isfun**, tombol **Buka Instagram**, **Salin @dgc.isfun** (dengan fallback seleksi manual), **Bagikan Gambar** (jika Web Share API file didukung perangkat), **Download Ulang**, **Edit Lagi**, dan **Buat Twibbon Lagi**.
- **100% Client-Side & Privat:** Foto pengguna hanya diproses lokal di browser via HTML5 Canvas 2D. Tidak ada unggahan ke server, tidak ada penyimpanan `localStorage`/`IndexedDB`, dan tidak ada login.

## Struktur Proyek

```text
.
├── index.html
├── package.json
├── config/
│   └── frames.json              # Konfigurasi dinamis 3 template frame
├── assets/
│   ├── frames/                  # Letakkan frame-01.png, frame-02.png, frame-03.png di sini
│   │   └── README.md
│   ├── branding/                # Logo resmi DANASTRA & Hall of Fame 2027
│   └── decorations/             # Ornamen heritage Sunda resmi
├── src/
│   ├── styles.css               # Design system Heritage Sunda responsif
│   ├── app.js                   # State machine wizard 3 langkah & interaksi UI
│   ├── frames.js                # Loader dinamis frames.json & validator alpha/dimensi
│   ├── photo.js                 # Validator magic bytes & decoder EXIF-safe
│   └── canvas-engine.js         # Pipeline komposisi 1080×1920, coverage guard, & ekspor PNG
└── scripts/
    ├── dev-server.mjs           # Server statis lokal tanpa dependensi eksternal
    └── validate-frames.mjs      # Validator CLI untuk file PNG frame owner
```

## Menjalankan Secara Lokal

Tidak memerlukan build step atau instalasi paket eksternal:

```bash
npm start
```

Buka `http://127.0.0.1:4173/` di browser.

## Memasukkan / Mengganti 3 Frame Resmi (Owner Workflow)

1. Siapkan 3 file PNG RGBA transparan berukuran tepat **1080 × 1920 px** (rasio 9:16).
2. Salin ke folder `assets/frames/` dengan nama:
   - `assets/frames/frame-01.png`
   - `assets/frames/frame-02.png`
   - `assets/frames/frame-03.png`
3. Validasi seluruh template sebelum publikasi:
   ```bash
   npm run validate-frames
   ```
4. Jika memperbarui file yang sudah live, tambahkan versi query di `config/frames.json` (mis. `./assets/frames/frame-01.png?v=2`) untuk cache busting.
5. Deploy seluruh folder statis ke hosting HTTPS (Netlify, Vercel, GitHub Pages, Cloudflare Pages, atau server web statis lainnya).

## Catatan Desain & Tahun

Perbedaan antara tahun acara **Pra Hall of Fame 2026** dan tahun identitas logo program **DANASTRA HALL OF FAME 2027** bersifat disengaja sesuai arahan kampanye resmi.
