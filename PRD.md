# PRD.md — Pra Hall of Fame 2026 · Twibbon Studio

Version 1.0 | 4 Desember 2026 | Status: MVP specification / belum dibangun

## 1. Product overview

Microsite Twibbon resmi untuk peserta dan Insan Danastra. User membuka satu link, langsung memilih salah satu dari tiga template frame Instagram Story, memasukkan foto, mengatur komposisi, menyimpan Twibbon HD, lalu diajak membagikan hasilnya ke Instagram Story dan tag **@dgc.isfun**.

Event headline: **I'M READY FOR PRA HALL OF FAME 2026**. Identitas program: **DANASTRA HALL OF FAME 2027**. Tagline: **SATU AKSI, RAIH PRESTASI**. Tahun berbeda disengaja.

## 2. Goals dan scope

### Goals

1. Pengguna dapat mulai memilih frame segera setelah membuka link, tanpa onboarding atau autentikasi.
2. Pengguna dapat membuat Twibbon yang sesuai frame asli, tanpa menginstal aplikasi.
3. Hasil siap unggah ke Instagram Story (PNG 1080 × 1920, rasio 9:16).
4. Pengguna mendapat CTA yang jelas untuk membagikan Story dan mention @dgc.isfun.
5. Owner dapat memasukkan/mengganti sendiri tiga file template tanpa mengubah kode editor.

### MVP in scope

- Tiga template frame statis, dikonfigurasi oleh owner/developer.
- 3-step wizard: pilih frame → upload & edit → download & share prompt.
- Upload foto lokal, pan/zoom/rotate/reset, preview real-time dan komposisi PNG.
- Responsive desktop/mobile, keyboard/touch, error handling, local-only processing.

### Out of scope

Login, form identitas peserta, database foto, penyimpanan cloud foto pengguna, admin dashboard/CMS untuk frame, background remover AI, filter wajah, leaderboard, watermark tambahan, pengiriman otomatis ke Instagram, Instagram OAuth, tracking Story/tag, pembuatan tiga artwork frame final oleh sistem, dan galeri publik. Upload frame oleh owner di MVP berarti mengganti file aset proyek/hosting; bukan fitur upload template untuk end user. Jika owner perlu mengganti template melalui UI admin tanpa redeploy, itu scope tambahan.

## 3. Personas dan user stories

| Role | User story |
| --- | --- |
| Peserta | Saya ingin langsung melihat 3 pilihan frame saat membuka link, agar bisa memilih desain favorit. |
| Peserta | Setelah memilih frame, saya ingin mengunggah foto dan mengatur posisi tanpa merusak desain frame. |
| Peserta | Saya ingin menyimpan file PNG HD yang siap dipakai untuk IG Story. |
| Peserta | Saya ingin tahu akun yang perlu saya tag saat membagikan hasil. |
| Owner | Saya ingin memasukkan tiga template PNG milik sendiri tanpa membuat ulang logika aplikasi. |

## 4. User flow dan routing

```mermaid
flowchart TD
  A[User membuka link] --> B[Step 1: Tampilkan tiga frame 9:16]
  B --> C[Pilih satu frame]
  C --> D[Klik Lanjutkan]
  D --> E[Step 2: Upload foto]
  E --> F{Foto valid dan bisa didekode?}
  F -- Tidak --> G[Tampilkan error dan coba lagi]
  G --> E
  F -- Ya --> H[Atur zoom, geser, rotasi; live preview]
  H --> I[Klik Download Twibbon HD]
  I --> J{PNG berhasil dibuat?}
  J -- Tidak --> K[Tampilkan error dan retry]
  K --> H
  J -- Ya --> L[Inisiasi save/download]
  L --> M[Step 3: Preview hasil dan ajakan IG Story]
  M --> N[User simpan / buka IG / tag @dgc.isfun secara manual]
  M --> O[Buat Twibbon Lagi]
  O --> B
  H -- Ganti frame --> B
  M -- Edit lagi --> H
```

### State & navigation

| Screen/state | Entry guard | Next action |
| --- | --- | --- |
| `/` (select) | none; default entry link | pilih frame valid lalu lanjut |
| `/edit` (edit) | frameId tersedia dan aset valid | upload/edit/export |
| `/share` (share) | blob PNG hasil export tersedia di session memory | simpan ulang/share/edit/buat lagi |

Boleh implementasi SPA dengan hash routes `/#/edit` dan `/#/share`, atau satu route dan state machine. Jika menggunakan real path, konfigurasi hosting SPA fallback. URL bukan sumber state foto. Akses langsung `/edit` tanpa pilihan atau `/share` tanpa hasil kembali ke Step 1 dengan pesan singkat. Back/forward browser harus konsisten dengan state. Jangan membuka file picker secara otomatis saat page load atau saat card dipilih.

- Kembali dari edit ke pilih frame: pertahankan foto lokal dan pilihan sebelumnya selama sesi masih aktif. Jika memilih frame lain, reset transform foto ke auto-fit sesuai frame baru. Bila frame sama, pertahankan transform.
- Ganti foto: reset transform, invalidasi hasil ekspor lama.
- Edit lagi: kembali ke editor dengan foto dan transform yang sama; ekspor ulang saat download berikutnya.
- Buat Twibbon Lagi: hapus foto, transform, hasil blob, revoke object URLs, kosongkan pilihan dan kembali ke Step 1.
- Reload/tab baru: sesi in-memory hilang, mulai kembali Step 1; tampilkan informasi ini secara wajar. Tidak ada penyimpanan foto melalui browser storage atau server.

## 5. Functional requirements

Prioritas P0 = wajib MVP; P1 = enhancement yang tidak memblokir rilis.

| ID | Prioritas | Requirement |
| --- | --- | --- |
| FR-01 | P0 | Home langsung menampilkan tiga slot preview frame 9:16 dan pilihan radio; tidak ada splash/landing ekstra. |
| FR-02 | P0 | Hanya satu frame valid dapat dipilih; tombol Lanjutkan aktif setelah pemilihan. |
| FR-03 | P0 | File PNG frame diambil dari konfigurasi lokal yang bisa diganti owner; template rusak/missing ditandai unavailable dan tidak bisa dipilih. |
| FR-04 | P0 | Step 2 menyediakan file picker JPG/JPEG, PNG, WebP; batas ukuran default 10 MB (10 × 1024² byte); verifikasi decode aktual, bukan hanya ekstensi/MIME. |
| FR-05 | P0 | Preview foto muncul di balik frame; foto tidak boleh menutupi artwork frame. Orientasi foto kamera/EXIF harus benar dan tidak diterapkan ganda. |
| FR-06 | P0 | Editor mendukung drag pointer/touch, alternatif tombol arah, zoom slider, rotate slider/tombol, reset posisi dan ganti foto. |
| FR-07 | P0 | Preview dan ekspor memakai model transform yang sama pada koordinat logis 1080 × 1920; tidak berubah saat viewport resize. |
| FR-08 | P0 | Download PNG 1080 × 1920; nama file `Pra-HOF-2026-frame-01.png` (sesuai frameId); tanpa watermark/UI tambahan. |
| FR-09 | P0 | Setelah PNG dibuat dan download diinisiasi, Step 3 menampilkan gambar final, ajakan IG Story dan mention `@dgc.isfun`. |
| FR-10 | P0 | Buka Instagram (profil resmi sesuai handle), salin handle, download ulang, edit lagi, dan buat ulang; fallback yang jelas jika clipboard/download tidak didukung. |
| FR-11 | P0 | Tidak mengirim foto, hasil PNG, metadata foto, atau identitas peserta ke server. Tidak perlu login. |
| FR-12 | P0 | UI responsif, label kontrol, fokus keyboard, pesan error aksesibel, tidak ada dead-end saat file gagal. |
| FR-13 | P1 | Native share file melalui Web Share API jika didukung (`navigator.canShare({files})`); fallback download manual. |
| FR-14 | P1 | Preview frame lebih besar (dialog aksesibel) bagi pengguna layar kecil; tidak membuka upload otomatis. |
| FR-15 | P1 | Analytics agregat non-PII jika disetujui owner; tanpa pelacakan foto, nama file, atau tag IG aktual. Default off. |

## 6. Kontrak aset frame (owner upload sendiri)

Owner akan menyediakan tiga template final. Setiap template:

- Format: PNG RGBA dengan alpha transparan sungguhan, bukan checkerboard yang sudah menyatu dengan gambar.
- Resolusi final: tepat 1080 × 1920 px (portrait 9:16). Jangan resize nonproporsional. Jika aset awal berbeda ukuran tapi rasio tepat, owner ekspor ulang pada resolusi target sebelum publish.
- Artwork (logo, teks, ornamen) sudah menyatu di area yang harus menutup foto; bagian foto transparan. Area transparan utama harus dapat memperlihatkan foto. Jangan menambahkan headline/logo secara programatik ke dalam hasil jika sudah ada di artwork.
- Hindari transparansi tidak disengaja di luar area foto. Jika desain memang memiliki transparansi dekoratif, review hasil komposisi secara visual.
- Saran ukuran file per frame: maksimal sekitar 3 MB (target performa, bukan syarat format keras).

### Struktur proyek yang disarankan

```text
assets/
  frames/
    frame-01.png       # owner menyediakan
    frame-02.png       # owner menyediakan
    frame-03.png       # owner menyediakan
  branding/            # logo resmi standalone, owner menyediakan
  decorations/         # paket PNG yang sudah tersedia
config/
  frames.json
src/
  ...
```

Paket handoff menyertakan contoh `config/frames.json` dan README folder frame; tidak ada gambar dummy yang dianggap template resmi. URL aset contoh bersifat relatif terhadap deployment base (`./assets/...`), resolve terhadap app base, bukan nested route. Jika memakai Vite, letakkan aset runtime di `public/assets/` atau gunakan mekanisme import yang ekuivalen.

```json
[
  {"id":"frame-01","label":"Frame 1","src":"./assets/frames/frame-01.png","width":1080,"height":1920,"enabled":true},
  {"id":"frame-02","label":"Frame 2","src":"./assets/frames/frame-02.png","width":1080,"height":1920,"enabled":true},
  {"id":"frame-03","label":"Frame 3","src":"./assets/frames/frame-03.png","width":1080,"height":1920,"enabled":true}
]
```

Owner workflow: salin PNG final ke folder frame → pertahankan nama atau ubah config → jalankan validasi dimensi/alpha dan cek preview → deploy/update hosting → smoke test ketiga frame. Gunakan cache busting/versioning ketika mengganti file agar user tidak melihat versi lama. Tidak ada template final yang dapat dipilih jika file belum tersedia.

## 7. Editor & export technical specification

### Architecture recommendation

Static client-side web app (HTML/CSS/TypeScript atau React + Vite jika tim memilih). Canvas 2D untuk komposisi dan ekspor; tidak membutuhkan backend, database, atau API key. Hosting HTTPS dengan aset same-origin. Jangan menerapkan stack rekomendasi sebagai kewajiban jika tim sudah memiliki stack lain. Tidak menggunakan screenshot DOM sebagai hasil ekspor.

### State model

```ts
type Frame = { id: string; label: string; src: string; width: 1080; height: 1920; enabled: boolean };
type Transform = { x: number; y: number; zoom: number; rotationDeg: number };
type Session = {
  step: 'select' | 'edit' | 'share';
  selectedFrameId: string | null;
  photo: HTMLImageElement | ImageBitmap | null;
  transform: Transform;
  output: Blob | null;
  busy: boolean;
};
```

- Koordinat `x,y` = pusat foto di canvas logis, awal `(540, 960)`. Transform foto dalam satuan canvas, bukan CSS px.
- Initial fit `baseScale = max(1080/photoWidth, 1920/photoHeight)`. Default zoom relatif `1`. Range rekomendasi 0.5–3.0; rotasi −180° hingga +180°, langkah tombol ±90°. Slider rotasi juga memungkinkan koreksi kecil. User dapat memperkecil bila diperlukan dan melihat area yang belum tertutup.
- Drag konversi delta CSS dengan `1080 / previewWidth` dan `1920 / previewHeight` pada preview proporsional. Batasi transform ke rentang finite yang masih wajar, sediakan reset. Untuk layar sentuh gunakan Pointer Events, pointer capture, cegah scroll hanya di area drag; jangan mengunci scroll halaman.
- Untuk memastikan hasil tidak punya area foto kosong, gunakan **guard coverage**: rekomendasi cek alpha mask frame dan inverse transform dari piksel transparan yang relevan ke batas foto. Jika ada area utama yang tidak tertutup, beri warning `Sesuaikan foto agar seluruh area frame terisi` dan disable export sampai pengguna memperbaiki. Alternatif konservatif: wajibkan foto menutup seluruh canvas jika mask tidak tersedia, dengan zoom maksimum yang cukup untuk memenuhi rotasi. Uji semua template asli agar guard tidak terpicu oleh transparansi dekoratif yang disengaja. Bila desain membutuhkan background fill, definisikan aturan per template terlebih dahulu; jangan diam-diam menambah warna/ornamen.
- Foto besar: decode dengan orientasi yang benar (uji EXIF), batasi resolusi kerja yang aman (mis. longest edge 4096 setelah orientasi, tanpa upscale), tangani gagal alokasi memori. Foto resolusi rendah boleh digunakan dengan hint kualitas; output tetap berukuran 1080 × 1920 tanpa menjanjikan ketajaman sumber.

### Render pipeline (pseudocode)

```js
const W = 1080, H = 1920;
function render(ctx, photo, frame, t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  if (photo) {
    const s = Math.max(W / photo.width, H / photo.height) * t.zoom;
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.rotate(t.rotationDeg * Math.PI / 180);
    ctx.scale(s, s);
    ctx.drawImage(photo, -photo.width / 2, -photo.height / 2);
    ctx.restore();
  }
  ctx.drawImage(frame, 0, 0, W, H);
}
```

Gunakan `ImageBitmap.width/height` atau dimensi natural untuk `HTMLImageElement` (jangan dimensi CSS). Pseudocode mengasumsikan foto sudah dinormalisasi ke dimensi intrinsik yang benar. Preview bisa memakai canvas 1080 × 1920 yang diperkecil melalui CSS, atau canvas dengan resolusi berbeda dan transform identik. Checkerboard adalah CSS preview, bukan pixel canvas. Render ulang dengan requestAnimationFrame saat drag; batasi frame decoding/render yang tidak diperlukan.

### Export dan share

1. Validasi frame + foto + transform/coverage; lock CTA sementara.
2. Render pada canvas ekspor 1080 × 1920 menggunakan model transform identik.
3. `canvas.toBlob(callback, 'image/png')`; handle null/error (termasuk tainted canvas). Semua aset frame sebaiknya same-origin. Jangan fetch foto dari URL luar.
4. Buat object URL hasil, gunakan anchor `download` atau alur save yang didukung browser. Simpan blob sementara untuk Step 3 dan download ulang; jangan revoke URL sebelum browser sempat memakainya.
5. Bila file berhasil dibuat dan save/download dimulai, tampilkan Step 3. Browser tidak menyediakan konfirmasi universal bahwa file sudah benar-benar tersimpan; copy UI tidak boleh menyatakan pasti sukses tersimpan.
6. Di iOS/browser yang tidak menghormati `download`, sediakan preview PNG dan petunjuk simpan gambar atau tombol share native bila didukung. Tombol Buka Instagram hanya menuju profil `https://www.instagram.com/dgc.isfun/`. Pengguna mengunggah Story dan membuat mention sendiri. Clipboard failure: tampilkan handle sebagai teks yang bisa diseleksi.
7. Revoke object URLs ketika mengganti aset, memulai ulang atau keluar; release ImageBitmap/canvas yang tidak digunakan.

## 8. Non-functional requirements

- **Privacy:** foto hanya diproses di perangkat, tidak dikirim server, tidak disimpan localStorage/IndexedDB, tidak dicatat dalam analytics/log. Tidak perlu izin kamera. Metadata EXIF dari foto sumber tidak disalin sengaja ke output canvas; uji hasil untuk memastikan tidak ada GPS/nama file sumber.
- **Security:** HTTPS hosting, static asset same-origin, validasi decode/ukuran, hindari HTML injection dari filename/label. Tidak ada secret/API key di frontend. CSP disarankan menyesuaikan kebutuhan asset/blob; tidak memuat script pihak ketiga yang tidak perlu.
- **Compatibility target:** Chrome/Edge desktop, Safari macOS/iOS, Chrome Android versi yang masih didukung saat rilis. Firefox desktop juga dites. File picker dan share OS dapat berbeda; sediakan fallback manual.
- **Accessibility:** WCAG 2.2 AA sebagai target; keyboard untuk pilih/edit, radio semantic, focus visible, aria-live pada error/status, text alternative untuk frame, decorative images hidden dari assistive tech.
- **Performance target (belum terukur):** LCP ≤2,5 detik dan CLS ≤0,1 pada skenario mobile representatif setelah optimasi; UI tampil lebih dahulu jika preview masih loading. Kompres PNG lossless dan cache versioned; hindari eager load aset dekoratif besar yang tidak tampil. Ekspor tidak boleh freeze lama; tampilkan busy state dan uji perangkat menengah. Target ekspor ≤5 detik pada perangkat uji yang disepakati, bukan jaminan semua perangkat.
- **Responsive:** tidak ada overflow horizontal pada 320 px; semua tombol utama dapat diakses dengan sentuhan; rasio preview selalu 9:16.

## 9. Acceptance criteria / QA

| ID | Scenario | Expected result |
| --- | --- | --- |
| AC-01 | Buka link baru di desktop & mobile | Langsung ada tiga slot frame, tidak ada splash/login. |
| AC-02 | Belum pilih frame | Lanjutkan disabled; tidak ada upload picker. |
| AC-03 | Pilih Frame 2 lalu Lanjutkan | Hanya Frame 2 selected; Step 2 menampilkan artwork Frame 2. |
| AC-04 | Ganti ke Frame 3 sebelum lanjut | Frame 2 deselected; preview berikutnya memakai Frame 3. |
| AC-05 | Frame PNG missing, corrupt, salah dimensi atau tanpa alpha | Slot unavailable; tidak bisa dipilih; frame valid lain tetap bisa digunakan. |
| AC-06 | Upload foto valid portrait, landscape, EXIF rotated | Preview orientasi benar, foto berada di belakang frame. |
| AC-07 | Upload PDF, HEIC yang tidak didukung, foto corrupt, >10 MB | Error jelas; editor tetap bisa mencoba file lain. |
| AC-08 | Drag, tombol arah, zoom, rotasi dan reset | Preview update; reset mengembalikan center/fit awal. |
| AC-09 | Foto digeser hingga area foto terbuka | Coverage warning/guard bekerja sesuai mask; tidak ekspor hasil kosong tanpa sengaja. |
| AC-10 | Resize/rotate perangkat setelah edit | Komposisi foto tetap sama; rasio frame tidak berubah. |
| AC-11 | Download untuk masing-masing 3 frame | PNG tepat 1080 × 1920, komposisi sesuai preview; logo/artwork tetap di atas, UI tidak ikut. |
| AC-12 | Klik download berulang atau toBlob gagal | Tidak ada ekspor ganda saat busy; jika gagal tetap di editor dengan retry. |
| AC-13 | PNG berhasil disiapkan | Step 3 tampil dengan hasil dan @dgc.isfun serta instruksi Story. |
| AC-14 | Buka Instagram / salin handle | Link menuju profil yang benar; copy tepat `@dgc.isfun` atau fallback manual. Tidak ada klaim auto-post. |
| AC-15 | Download ulang / Edit Lagi | Hasil sama untuk download ulang; editor mempertahankan foto/transform saat edit lagi. |
| AC-16 | Kembali dan pilih frame berbeda | Foto tetap ada; posisi reset ke fit awal untuk frame baru. |
| AC-17 | Buat Twibbon Lagi / refresh / akses langsung editor tanpa state | Kembali Step 1 dengan state sesuai aturan; foto lama tidak bocor. |
| AC-18 | Pantau network saat upload, edit dan ekspor | Tidak ada request yang membawa foto/hasil/metadata pengguna. |
| AC-19 | Keyboard saja, touch dan layar 320 px | Semua aksi inti dapat dijalankan, fokus terlihat dan tidak overflow. |
| AC-20 | Safari iOS / native share unsupported | Ada cara manual untuk menyimpan gambar; workflow tidak buntu. |
| AC-21 | Owner mengganti file frame lalu redeploy | Preview dan export memakai file baru setelah cache busting; kode editor tidak berubah. |

## 10. Release & measurement

- Rilis 1: implementasi wizard dan editor dengan placeholder yang ditandai sebagai belum tersedia.
- Rilis event: owner memasukkan tiga frame final dan logo resmi, tes seluruh AC P0 dengan file nyata; review visual sesuai DESIGN.md; publish di hosting HTTPS yang dipilih owner.
- Opsional analytics agregat: `frame_selected`, `photo_ready`, `export_prepared`, `instagram_clicked`; jangan memasukkan filename atau data foto. Funnel `export_prepared / unique sessions`, pilihan frame, dan klik Instagram bisa dijadikan indikator bila analytics diaktifkan. Klik Instagram bukan bukti Story diposting; tidak ada data aktual saat dokumen ini dibuat.
- Final sign-off: tiga template valid, export HD terbukti, tidak ada transfer foto, UI responsive, copy @dgc.isfun akurat, link publik diuji.

## 11. Open items dan assumptions

- 3 template PNG final dan logo brand standalone belum diberikan; owner akan menambahkan. Halaman home dapat dirancang sekarang tetapi belum siap go-live sampai aset valid.
- Belum ada URL/domain/hosting final; tidak perlu menentukan untuk tahap spesifikasi. Target stack, batas 10 MB, perilaku reset/retensi state, dan tanpa default selection merupakan keputusan rekomendasi MVP yang bisa disesuaikan.
- Tidak ada admin upload template di MVP; owner mengganti file statis. Jika yang dimaksud upload melalui admin website, perlu scope autentikasi/storage tambahan.
- Tidak ada auto-post Instagram; proses upload Story dan mention tetap dilakukan pengguna.
- Dokumen ini bukan implementasi website, belum ada pengujian browser untuk spesifikasi baru. Aset dekorasi yang tersedia sebagian kecil resolusinya; review/upgrade jika dibutuhkan.
