# DESIGN.md — Pra Hall of Fame 2026 · Twibbon Studio

Version 1.0 | 4 Desember 2026 | Status: design specification, belum implementasi

## 1. Design intent

Bangun website Twibbon resmi Danastra dengan identitas visual Hall of Fame 2027 dan headline acara **I'M READY FOR PRA HALL OF FAME 2026**. Pengalaman harus terasa seperti microsite event premium bernuansa heritage Sunda, bukan dashboard admin atau poster statis yang diberi tombol.

**Keputusan utama:** halaman pertama yang dibuka dari link adalah pemilihan tiga frame. Tidak ada splash screen, welcome screen, login, tombol “Buat Twibbon Sekarang” sebelum pilihan frame, atau upload foto sebelum pemilihan frame. Gunakan tiga langkah terpisah dengan satu area utama per langkah. Semua frame berukuran 9:16, output 1080 × 1920 px.

Visual prioritas desktop, tetapi harus nyaman di smartphone karena output akan dibagikan ke Instagram Story. Bahasa UI Indonesia, dengan judul kampanye berbahasa Inggris sesuai referensi.

## 2. Referensi dan aset

- `references/poster-hof-2027.png`: poster sumber identitas, warna, ornamen dan logo.
- `references/home-ui.png`: referensi komposisi halaman pemilihan frame; bukan screenshot yang dipasang sebagai UI.
- `references/flow-ui.png`: referensi urutan tiga langkah; ketiga panel di gambar bukan tiga panel yang tampil bersamaan di website.
- `assets/decorations/`: aset PNG dari desain sebelumnya.
- `assets/frames/frame-01.png`, `frame-02.png`, `frame-03.png`: disediakan pemilik program nanti, **belum termasuk**. Jangan membuat template final baru, mengubah desain, atau mengganti rasio file milik owner.
- `assets/branding/`: tempat file logo resmi HOF 2027, FIFGROUP, DANASTRA (PNG transparan/SVG) dari owner. Logo berdiri sendiri belum tersedia dalam paket; gunakan placeholder teks yang jelas di prototipe sampai file resmi diberikan. Jangan menggambar ulang logo atau memotong logo dari mockup generatif.

### Asset map

| File di `assets/decorations/` | Penggunaan |
| --- | --- |
| `01_lengkungan_etnik.png` | Bingkai area hero; opsional sebagai layer |
| `02_gunung_matahari.png` | Ornamen di belakang logo |
| `03_pohon.png` | Pohon kiri/kanan, boleh mirror |
| `04_awan.png` | Awan dekoratif dekat hero |
| `05_gedung_sate.png` | Tengah footer |
| `06_ornamen_sudut_kanan.png` | Sudut kanan bawah |
| `07_ornamen_sudut_kiri.png` | Sudut kiri bawah |
| `08_perbukitan.png` | Layer footer |
| `09_border_kotak.png` | Strip tepi atas/bawah |
| `10_karakter_wanita.png` | Karakter kiri hero, opsional |
| `11_karakter_pria.png` | Karakter kanan hero, opsional |
| `12_background_krem.png` | Dasar krem alternatif |
| `13_background_lengkap.png` | Background desktop lengkap, tanpa logo/headline/controls |

**Strategi background:** default gunakan `13_background_lengkap.png` untuk desktop, dengan pemisahan region hijau atas dan krem isi menggunakan CSS agar konten bisa tumbuh; jangan stretch tidak proporsional. Untuk mobile atau layar tinggi, gunakan dasar krem/hijau dan layer ornamen individual yang ditempatkan responsif. Pilih salah satu pendekatan pada tiap breakpoint; jangan menumpuk semua ornamen di atas background yang sudah berisi ornamen sama. Aset individual sebagian beresolusi kecil (terutama karakter), sehingga jangan diperbesar sebagai elemen full-screen; gunakan aset HD owner jika tersedia. Aset dekoratif tidak boleh ikut tercetak dalam hasil foto, kecuali sudah menjadi bagian dari frame final yang diunggah owner.

## 3. Art direction

- Heritage Sunda, vintage festival, ilustrasi flat/vector-inspired; emerald, marun, emas, krem.
- Hierarki: judul kampanye dan frame adalah fokus. Logo HOF 2027 menjadi identitas program; 2026 tetap tahun Pra HOF. Jangan menyeragamkan kedua tahun tersebut.
- Ornamen hanya di hero, pinggir dan footer. Area pemilihan dan pengaturan foto harus lapang dan bersih.
- Tidak ada brush, doodle, grunge, random dash, glow berlebihan, glassmorphism, drop shadow berat, tekstur AI atau efek neon.
- Jangan gunakan gambar mockup sebagai tombol, headline, card, atau teks interaktif. Semua kontrol dan copy harus berupa HTML yang dapat diakses.

## 4. Design tokens

Palet rekomendasi (diadaptasi dari poster, bukan brand guideline resmi):

```css
:root {
  --hof-green: #074735;
  --hof-green-dark: #07382C;
  --hof-maroon: #881326;
  --hof-maroon-hover: #6E1020;
  --hof-gold: #F2B94B;
  --hof-cream: #FFF4DE;
  --hof-surface: #FFFDF8;
  --hof-ink: #17352C;
  --hof-muted: #56645C;
  --hof-border: #D8C5A5;
  --hof-success: #236A48;
  --hof-danger: #9C2033;
  --radius-card: 16px;
  --radius-button: 12px;
  --shadow-card: 0 4px 14px rgba(29, 35, 22, .08);
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-6: 24px;
  --space-8: 32px;
}
```

- Display/headline: Fraunces 800/900 atau serif vintage sejenis, fallback Georgia bold. Jika owner menyediakan headline artwork PNG resmi, gunakan untuk hero dengan teks judul aksesibel; tetap sediakan HTML title yang dapat dibaca screen reader.
- Body/UI: Plus Jakarta Sans 400–700 atau system sans-serif. Self-host font jika tersedia, fallback lokal; tidak wajib mengambil dari CDN.
- Desktop H1 36–48 px; mobile 26–32 px. Subheading 20–24 px, body 15–16 px, label 14–16 px. Button 16 px semibold. Line height body 1.5.
- CTA utama: marun + teks putih/krem; gold untuk aksen atau garis seleksi, jangan gunakan emas sebagai teks kecil di atas krem.
- Target sentuh minimum 44 × 44 CSS px. Fokus keyboard jelas dengan outline kontras, bukan warna saja. WCAG AA untuk teks dan kontrol.

## 5. Global shell & layout

- Design reference desktop: 1440 × 900; cek juga 1366 × 768, 1920 × 1080, 390 × 844 dan 320 px lebar.
- Kontainer isi `max-width: 1120px`, padding desktop 32 px, tablet 24 px, mobile 16 px.
- Header brand: FIFGROUP + DANASTRA di kiri (jika aset resmi tersedia), logo HOF 2027 di tengah hero; ornamen tidak menghalangi navigasi.
- Hero desktop ringkas, target 180–235 px; mobile 120–160 px. Headline wajib terbaca tanpa memenuhi separuh layar. Stepper segera di bawah hero.
- Stepper: `1 Pilih Frame` → `2 Upload & Atur Foto` → `3 Bagikan`. Tampilkan aktif/selesai/belum aktif dengan ikon, angka, teks; jangan hanya warna. Langkah mendatang tidak bisa dilompati.
- Footer ringkas: `SATU AKSI, RAIH PRESTASI` dan identitas program. Dekorasi `pointer-events: none`, `aria-hidden="true"`; jangan fixed menutupi CTA.
- Semua layar scroll normal bila diperlukan; tidak pakai tinggi viewport yang memotong konten. Prioritaskan ketiga pilihan terlihat pada desktop tanpa scroll yang tidak perlu.

## 6. Screen 01 — Choose Your Frame (Home)

**Route `/`**. Ini halaman yang pertama kali terlihat saat link dibuka.

### Copy final

- Eyebrow: `TWIBBON STUDIO`
- Campaign headline: `I'M READY FOR PRA HALL OF FAME 2026`
- Section heading: `Pilih Frame Twibbon Favoritmu!`
- Supporting copy: `Pilih satu dari tiga frame untuk menunjukkan semangatmu menuju Pra Hall of Fame 2026.`
- Cards: `Frame 1`, `Frame 2`, `Frame 3` (nama bisa diubah via konfigurasi).
- CTA: `Lanjutkan` (opsional ikon panah kanan).
- Hint: `Pilih satu frame untuk melanjutkan.`

### Desktop wireframe (struktur, bukan gambar final)

```text
┌─────────────────────────────────────────────────────┐
│ FIFGROUP · DANASTRA      Logo HOF 2027               │
│      I'M READY FOR PRA HALL OF FAME 2026            │
│       1 Pilih Frame   2 Upload Foto   3 Bagikan     │
│            Pilih Frame Twibbon Favoritmu!            │
│       ┌─────────┐   ┌─────────┐   ┌─────────┐       │
│       │         │   │         │   │         │       │
│       │  9:16   │   │  9:16   │   │  9:16   │       │
│       │         │   │         │   │         │       │
│       └─────────┘   └─────────┘   └─────────┘       │
│        ○ Frame 1     ○ Frame 2     ○ Frame 3         │
│                    [ Lanjutkan → ]                  │
│                SATU AKSI, RAIH PRESTASI             │
└─────────────────────────────────────────────────────┘
```

- Desktop: 3 frame cards horizontal, gap 24–32 px, preview lebar 160–205 px (dapat mengikuti tinggi viewport secara fleksibel), **aspect-ratio: 9 / 16**. Thumbnail `object-fit: contain`, jangan crop. Label di luar area gambar. Background area transparan gunakan checkerboard netral halus hanya dalam preview.
- Mobile: 3 pilihan tetap tersedia langsung. Pada 360–767 px gunakan tiga thumbnail kecil (grid 3 kolom, `minmax(0, 1fr)`, gap 8–12 px) dengan opsi preview besar jika diperlukan. Pada lebar sangat kecil, layout boleh 2+1 tanpa overflow; CTA setelah semua pilihan.
- Gunakan radio group semantik. Seluruh card bisa diklik/tap. Awal belum ada pilihan (keputusan desain). Hanya satu pilihan aktif; selected card memakai border marun/gold dan checkmark. Fokus keyboard independen dari status pilihan.
- CTA disabled sebelum frame valid dipilih, lalu aktif. Klik card hanya memilih, tidak membuka file picker. Klik Lanjutkan baru masuk langkah 2.
- Frame belum tersedia: placeholder 9:16 dengan teks `Template belum tersedia`, disabled dan tidak dapat dipilih. Jangan tampilkan frame palsu sebagai desain resmi.

## 7. Screen 02 — Upload & Customize

**Route `/edit` atau state setara**. Hanya dapat dibuka setelah frame dipilih.

- Heading: `Upload & Atur Fotomu`
- Subheading: `Pilih foto terbaikmu, lalu sesuaikan dengan frame pilihanmu.`
- Desktop: preview di kiri (9:16, lebar sekitar 260–320 px, sesuai viewport) dan panel kontrol di kanan (lebar 320–400 px). Mobile: preview di atas, kontrol di bawah; tidak ada scroll horizontal.
- Frame berada di layer depan; foto di belakang. Sebelum upload, area kosong menampilkan checkerboard; file picker hanya dibuka dari aksi eksplisit `Upload Foto`.
- Panel: `Upload Foto` / `Ganti Foto`, petunjuk `JPG, PNG, atau WebP · Maks. 10 MB`, slider `Zoom`, slider `Rotasi`, tombol putar kiri/kanan, `Geser Foto` (drag/touch dan tombol arah), `Reset Posisi`.
- Setelah foto dimuat, tampilkan hint `Geser foto agar pas dengan frame.` Kontrol edit dan ekspor disabled sebelum gambar valid. Persentase zoom dan derajat rotasi terlihat.
- Secondary: `Kembali / Ganti Frame`. Primary: `Download Twibbon HD`. Teks kecil: `PNG · 1080 × 1920 px`.
- Preview mengikuti hasil ekspor secara tepat, tanpa distorsi. Dekorasi halaman, checkerboard preview, tombol dan label tidak masuk output.
- Error dekat kontrol, bukan alert browser yang mengganggu. Saat ekspor tampilkan `Menyiapkan Twibbon...`, disable klik berulang; bila gagal tawarkan ulang.

## 8. Screen 03 — Share Your Moment

**Route `/share` atau state setara**. Tampil setelah file berhasil disiapkan dan proses save/download diinisiasi, bukan klaim file pasti tersimpan di perangkat.

- Heading: `Twibbon-mu Siap!`
- Campaign message: `YOUR HOF, YOUR MOMENT!`
- Copy: `Tunjukkan semangatmu menuju Pra Hall of Fame 2026! Bagikan Twibbon-mu di Instagram Story dan jangan lupa tag @dgc.isfun.`
- Desktop: thumbnail hasil final 9:16 di kiri; ajakan IG Story di kanan. Mobile: stack preview, copy dan tombol.
- CTA utama: `Buka Instagram` (tautan profil `https://www.instagram.com/dgc.isfun/`, bukan jaminan membuka composer Story).
- CTA pendukung: `Salin @dgc.isfun`, `Download Ulang`, `Edit Lagi`, `Buat Twibbon Lagi`. Jika perangkat mendukung share file native, tombol `Bagikan Gambar` boleh tampil sebagai tambahan; pemilihan Instagram tetap manual.
- Petunjuk singkat: `1. Simpan gambar. 2. Buka Instagram Story dan pilih gambar. 3. Tag @dgc.isfun, lalu posting.`
- Jangan mengklaim Story sudah diunggah atau tag aktif otomatis. Tidak ada integrasi akun Instagram/login.

## 9. UI states & interaction rules

| Component | States |
| --- | --- |
| Frame card | loading, unavailable/error, idle, hover, focus, selected |
| Main CTA | disabled, active, focus, loading, error/retry |
| Photo upload | empty, decoding, ready, unsupported, oversized, decode failure |
| Editor | empty, ready, adjusting, exporting, export failed |
| Share | export prepared, copy success/failure, native share unavailable |

- Animasi ringan 120–200 ms (hover/selection); hormati `prefers-reduced-motion`.
- Error copy: `Foto tidak dapat dibuka. Coba JPG, PNG, atau WebP.` / `Ukuran foto melebihi 10 MB.` / `Frame belum tersedia. Silakan coba lagi nanti.` / `Twibbon belum berhasil disiapkan. Coba unduh kembali.`
- Jangan membuat dialog permission atau login yang tidak dibutuhkan. Tidak perlu dark mode untuk versi event ini.

## 10. Handoff checklist

- [ ] 3 file frame PNG transparan dari owner, 1080 × 1920 px.
- [ ] Logo resmi HOF 2027 dan logo brand standalone dari owner (jika ingin tampil sebagai aset gambar).
- [ ] Validasi rasio dan alpha frame sebelum publish.
- [ ] Tampilan 3 frame di desktop dan mobile; tidak ada welcome screen ekstra.
- [ ] Implementasi semua kontrol, keyboard, focus, error dan download sesuai PRD.
- [ ] Hasil output dibandingkan dengan preview dan contoh frame asli.
- [ ] Review visual akhir dengan frame resmi dan aset HD bila diperlukan.
