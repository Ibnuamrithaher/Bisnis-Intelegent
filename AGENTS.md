# Aturan Pengembangan — Bahan Ajar Interaktif Bisnis Intelegent

Aturan ini berlaku untuk seluruh isi repository. Tujuannya menjaga agar pengembangan berikutnya tetap mengikuti arsitektur, alur build, konvensi konten, dan batasan keamanan yang sudah ada.

Urutan prioritas:

1. Permintaan eksplisit pengguna pada tugas yang sedang berjalan.
2. Aturan di file ini.
3. `README.md`, `build.js`, `src/meta.js`, dan pola kode yang sudah ada.

Jika permintaan baru sengaja mengubah arsitektur atau aturan bisnis, perbarui file ini pada perubahan yang sama. Jangan diam-diam melanggar aturan lama.

## 1. Identitas dan Batasan Produk

- Produk utama adalah bahan ajar statis Business Intelligence untuk 16 slot pertemuan: 14 pertemuan berisi materi dan P07–P08 sebagai slot kosong.
- Setiap pertemuan berisi materi disusun untuk 45 menit teori dan 100 menit praktik, dengan tab Ringkasan, Teori, Praktik, Kuis, Bank Soal (opsional), serta Rangkuman & Tugas. Slot kosong hanya menyediakan kerangka halaman.
- Pemetaan RPS materi asli wajib dipertahankan: P01–P06 = minggu 1–6, P09 = minggu 7, UTS minggu 8, P10–P16 = minggu 9–15, UAS minggu 16. P07–P08 tidak memiliki minggu RPS.
- Bobot nilai yang sudah tertulis adalah 40% tugas, 30% UTS, 30% UAS. Jangan mengubah angka ini tanpa permintaan eksplisit.
- Hasil utama di `dist/` harus dapat dibuka langsung di browser melalui `file://`, tanpa server, framework, atau langkah instalasi.
- Bahasa konten adalah Bahasa Indonesia. Istilah teknis Inggris seperti Extract, Transform, Load, Star Schema, dan DAX boleh dipertahankan bila sudah menjadi bagian materi.

## 2. Peta Sumber dan Artefak

### Bahan ajar utama

- `src/meta.js`: sumber kebenaran metadata 16 slot pertemuan, minggu RPS, CPMK, topik, agenda, ringkasan, dan tugas.
- `src/content/p01.html` sampai `src/content/p16.html`: fragmen isi per pertemuan. P07 dan P08 sengaja kosong. Konten harus memiliki pane `teori`, `praktik`, dan `kuis`; pane `soal` bersifat opsional. Build yang menambahkan pane `ringkasan` dan `tugas`.
- `src/base.css` dan `src/lib.js`: tema dasar dan API bersama `BI.*` untuk komponen, chart SVG, kuis, checklist, generator data, simulasi, dan bank soal.
- `src/premium.css` dan `src/premium.js`: lapisan tema `.hv` ("high-end visual design"), dark/light token, dan scroll reveal berbasis `IntersectionObserver`.
- `src/img/p09/` dan `src/img/p11/`: gambar tangkapan layar praktikum. Referensikan dengan pola persis `src="img/pNN/nama.jpg"` agar `build.js` menyematkannya sebagai base64.
- `build.js`: merakit `src/` menjadi `dist/index.html` dan `dist/pertemuan-01.html` sampai `dist/pertemuan-16.html`.
- `dist/`: artefak hasil build yang ikut di-commit. Jangan mengedit file di `dist/` secara manual.
- `src/soal-p01.js` dan `src/soal-p02.js`: sumber bank soal yang pernah disisipkan lewat `merge-soal.js`. Setelah bank soal ada di `src/content/pNN.html`, konten di sana adalah versi efektif. `merge-soal.js` tidak menyinkronkan ulang file yang sudah memiliki `id="soal"`.
- `src/p03-teori.html` dan `src/p03-teori.js`: file eksperimental yang tidak dirujuk oleh `build.js`. Jangan jadikan sumber utama P03 tanpa permintaan eksplisit untuk menghidupkannya kembali.

### Paket praktikum dan tugas

- `praktikum-p03-mandiri/`: paket praktikum SegarMart, berisi halaman HTML, data kotor, ZIP, generator `generator/gen2.py`, `generator/key2.json`, dan `kunci-jawaban-dosen.md`.
- `tugas-p01-p02/`: tugas terpadu NusaMart, berisi halaman HTML, data, ZIP, dan `kunci-jawaban-dosen.md`.
- `praktikum-p09-guide/`: data Power BI, file `.pbix`, dan `screenshots/` untuk panduan praktikum P09/P11.
- `uts/`: delapan paket dataset UTS. `uts/dataset/` berisi dataset dan soal per paket, `uts/generator/` berisi generator dan kunci JSON, `uts/publik/` hanya untuk paket mahasiswa, dan `uts/kunci-dosen/` khusus dosen.

### Verifikasi dan referensi desain

- `test/check.js`: membuka halaman `dist/` di Microsoft Edge headless, mengklik kontrol, dan melaporkan error JavaScript.
- `test/open.js`: memeriksa apakah pembahasan bank soal pada satu halaman `dist/` kosong.
- `.claude/skills/`: referensi gaya visual. Ini bukan perintah untuk mengganti arsitektur proyek.

## 3. Aturan Inti Pengembangan

### Jangan mengubah jalur teknologi tanpa alasan

- Proyek ini sengaja memakai HTML, CSS, dan JavaScript vanilla yang dirakit oleh Node.js tanpa `package.json`, framework, bundler, atau dependensi npm.
- Jangan menambahkan React, Next.js, Tailwind, Vite, TypeScript, atau library eksternal lain kecuali pengguna meminta perubahan stack secara eksplisit.
- Gunakan hanya modul bawaan Node.js untuk skrip build/test. Jangan menambah dependensi runtime untuk fitur inti.
- Jangan mengubah struktur navigasi, nama file `pertemuan-XX.html`, jumlah 16 slot pertemuan, atau pemetaan minggu RPS tanpa permintaan eksplisit.

### Jangan mengedit hasil generate secara manual

- Untuk bahan ajar utama: ubah `src/`, lalu jalankan `node build.js`. Jangan memperbaiki `dist/` langsung karena perubahan akan hilang pada build berikutnya.
- Untuk UTS: ubah `uts/generator/gen_uts.py` atau `md2html.py`, lalu jalankan generator untuk memperbarui dataset, `soal-uts.html`, ZIP mahasiswa, `kunci-jawaban-uts.md`, dan `key_uts.json`.
- Untuk data SegarMart: perubahan data harus berasal dari `praktikum-p03-mandiri/generator/gen2.py`, bukan edit manual file CSV/XLSX/SQL.
- Pertahankan seed dan sifat deterministik generator. Jangan mengubah seed, aturan data kotor, atau rumus kunci tanpa memperbarui soal, kunci, dan artefak turunannya secara konsisten.
- Jangan mengedit file biner `.pbix`, `.xlsx`, `.zip`, atau screenshot secara manual sebagai pengganti memperbarui sumber atau tool yang menghasilkannya, kecuali tugas memang meminta perubahan biner tersebut.

## 4. Aturan Konten Bahan Ajar

- Semua pertemuan adalah mandiri. Jangan menambah dependensi yang membuat satu halaman membutuhkan file eksternal lokal atau server.
- Pertahankan struktur pane:
  - `teori`, `praktik`, dan `kuis` wajib ada.
  - `soal` opsional untuk bank soal.
  - Jangan membuat pane `ringkasan` atau `tugas` di fragmen karena keduanya dihasilkan `build.js`.
- Gunakan `BI.*` dari `src/lib.js` untuk visual, kuis, checklist, agenda, format angka, generasi data, dan bank soal. Jika menambah helper bersama, daftarkan di objek `return` pada akhir `src/lib.js`.
- Script khusus halaman boleh ditulis inline dengan tag polos `<script>...</script>` di bagian akhir fragmen. `build.js` mengekstrak tag tersebut dan memindahkannya setelah DOM siap. Jangan memakai `<script src="...">` atau atribut tambahan pada tag script di fragmen karena tidak ditangani oleh build.
- Jangan menduplikasi implementasi chart/helper di banyak halaman bila dapat ditempatkan di `src/lib.js`.
- Gunakan `BI.h`, `BI.el`, dan helper DOM yang aman. Jangan memasukkan input pengguna atau data eksternal tak terpercaya langsung ke `innerHTML` tanpa escape.
- Referensi gambar harus memakai `src="img/..."` dengan format `.jpg`, `.jpeg`, atau `.png`. Ekstensi lain tidak disematkan oleh regex build saat ini.
- Jangan menaruh karakter `<` atau `&` mentah pada field metadata `src/meta.js` yang akan di-escape; gunakan teks biasa atau entitas yang sesuai dengan alur build.
- Pertahankan pola penamaan DOM ID dan prefix per halaman/fitur agar tidak terjadi benturan saat script digabung ke satu halaman.
- Jangan mengubah fakta akademik, nama dosen, referensi, CPMK, atau kasus tanpa dasar dari file sumber atau permintaan pengguna.

## 5. Aturan UI dan Aksesibilitas

- Tema `.hv` adalah lapisan premium untuk halaman utama. Gunakan token CSS yang sudah ada di `src/base.css` dan `src/premium.css`; jangan menyebarkan warna, radius, shadow, atau font hardcoded baru.
- Dukungan mode terang, mode gelap, dan `prefers-reduced-motion` wajib dipertahankan.
- Jangan menambah listener `window.addEventListener('scroll')` untuk animasi. Gunakan `IntersectionObserver`, CSS, atau mekanisme lain yang tidak memicu reflow terus-menerus.
- Gunakan breakpoint dan pola responsif yang sudah ada. Grid utama runtuh menjadi satu kolom pada lebar sekitar 820px.
- Semua tombol, input, dan kontrol interaktif harus tetap dapat diklik tanpa error JavaScript dan memiliki label/teks yang jelas.
- `.claude/skills/high-end-visual-design/SKILL.md` menjadi acuan arah visual premium, tetapi rekomendasi React/Tailwind/Google Fonts di dalamnya tidak boleh mengalahkan batasan stack proyek ini.
- `.claude/skills/design-taste-frontend/SKILL.md` relevan untuk eksplorasi desain, bukan mandat untuk menulis ulang situs atau menambah dependensi.
- Jangan menambah Font Awesome, Material Icons, atau library ikon baru. Ikon yang ada menggunakan SVG inline dan teks/unicode yang sudah disepakati.

## 6. Aturan Keamanan dan Publikasi

- File berikut khusus dosen dan tidak boleh masuk ke paket mahasiswa, halaman publik, atau direktori deploy publik:
  - `praktikum-p03-mandiri/kunci-jawaban-dosen.md`
  - `praktikum-p03-mandiri/generator/key2.json`
  - `tugas-p01-p02/kunci-jawaban-dosen.md`
  - `uts/kunci-dosen/**`
  - `uts/generator/key_uts.json`
- `uts/publik/` hanya boleh berisi `index.html` dan paket ZIP mahasiswa. ZIP mahasiswa tidak boleh memuat file kunci, generator, atau data bersih dosen.
- Jangan menyalin, commit, atau mengunggah private key SSH, `.pem`, password, token, atau kredensial ke repository.
- Jangan mengubah izin file, ACL, atau konfigurasi server di luar workspace tanpa permintaan eksplisit.
- Sebelum deploy, konfirmasi target dan hanya publikasikan artefak publik yang dimaksud:
  - situs utama: isi `dist/`;
  - paket UTS mahasiswa: isi `uts/publik/`;
  - jangan pernah mengunggah root repository atau folder `kunci-dosen`/`generator`.
- Jangan menghapus file remote atau lokal secara rekursif tanpa target yang jelas dan izin pengguna.

## 7. Perlindungan Pekerjaan yang Sudah Ada

- Sebelum mengubah apa pun, periksa `git status --short`.
- Perubahan dan file untracked yang sudah ada adalah milik pengguna. Jangan reset, checkout, overwrite, atau menghapusnya tanpa izin.
- Jangan menjalankan `git reset --hard`, `git checkout --`, atau penghapusan rekursif untuk "membersihkan" worktree.
- Buat perubahan sekecil mungkin pada lapisan yang bertanggung jawab. Hindari refactor massal atau perubahan format di luar kebutuhan tugas.
- Jika build menulis ulang semua halaman `dist/`, pastikan tidak ada perubahan manual pengguna yang belum aman di `dist/`. Laporkan konflik alih-alih menimpanya.

## 8. Alur Kerja dan Definisi Selesai

Untuk perubahan bahan ajar utama:

1. Periksa worktree dan file terkait.
2. Edit `src/` atau skrip sumber, bukan `dist/`.
3. Jalankan `node build.js`.
4. Jalankan `node test/check.js` (atau `node test/check.js 07` untuk verifikasi terarah).
5. Periksa diff agar hanya file yang relevan berubah dan tidak ada kunci jawaban yang bocor ke area publik.

Catatan pengujian:

- `test/check.js` membutuhkan Microsoft Edge pada path yang tertulis di skrip. Jika lingkungan tidak menyediakan Edge, laporkan kegagalan lingkungan tersebut; jangan mengklaim pengujian lulus.
- `test/open.js` dapat digunakan untuk memeriksa pembahasan bank soal setelah halaman dibangun.
- Perubahan pada generator hanya boleh dijalankan bila tugas memang menyentuh data/generator, karena generator dapat menulis ulang banyak artefak. Periksa diff dan pastikan kunci serta ZIP konsisten.

Sebuah perubahan dianggap selesai hanya jika:

- tujuan pengguna terpenuhi tanpa memperluas scope;
- sumber yang benar sudah diubah dan artefak generated sudah sinkron;
- build/test yang relevan lulus, atau keterbatasan lingkungan dilaporkan jujur;
- tidak ada file rahasia/kunci dosen yang masuk ke area publik;
- tidak ada pekerjaan pengguna yang tidak terkait ikut tertimpa;
- dokumentasi atau aturan di file ini diperbarui bila perilaku proyek memang berubah secara sengaja.
