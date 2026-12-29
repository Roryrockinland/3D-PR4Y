# Catatan & Roadmap: Konsistensi AI Architect Lintas Model (Blueprint-First)

> **Status:** Catatan perencanaan — **belum mengubah atau menghapus fungsi kode yang ada.**
> **Tujuan:** Memastikan **semua model AI** (Gemini, Claude, GPT, Custom/Lokal kecil, maupun Mode Offline) menghasilkan desain 3D BIM yang **konsisten, logis, rapi, bebas clash, dan sesuai standar Indonesia** tanpa mengorbankan fitur yang sudah berjalan.

---

## 1. Prinsip Inti

> **Jangan suruh AI menghitung koordinat 3D mentah. Suruh AI membuat *Blueprint Semantik* (program ruang), lalu kode kita (*Deterministic Solver*) yang merakit 100% geometri 3D, bukaan, atap, MEP, dan RAB.**

---

## 2. Kondisi Fondasi yang Sudah Ada di Project (Dipertahankan)

Modul-modul berikut **tetap dipertahankan** dan akan menjadi tulang punggung roadmap ini:

- `src/engine/aiConstraintEngine.js` — Aturan arsitektur *BOLEH / TIDAK BOLEH* (BFS reachability, cek T-junction pintu, jendela hanya dinding luar, kolom di sudut/pertemuan, cek furnitur).
- `src/engine/aiLayoutValidator.js` — `repairJsonString()`, `applyAiPatchToProject()` (patch inkremental `add/update/remove`), `enforceArchitecturalLayoutRules()`.
- `src/engine/sniDesignValidator.js` — `runSniDesignAudit()` (SNI 03-6572 ventilasi ≥10%, pintu, tangga multi-lantai, atap, listrik PUIL 2011, utilitas PBG Septic/Toren, clash detection, skor 0–100 & grade A/B/C).
- `src/engine/siteLandEngine.js` — Bentuk poligon tanah & letak jalan (`siteConfig`).
- `src/engine/floorLabelEngine.js` — Unified `floorLabels[]` & sinkronisasi otomatis tinggi tembok (kunci puncak).
- `src/engine/mepPropertyCatalog.js` — Auto Box MCB luar, saklar multi-tombol (1–4 tombol), kalkulasi panjang kabel & pipa PVC ke RAB.
- `src/engine/indonesiaHouseTemplates.js` & `src/utils/offlineArchitectBrain.js` — Kerangka tipologi rumah Indonesia & fallback offline.
- `src/utils/aiArchitectRouter.js` — Routing multi-provider AI, sinkronisasi batas `siteConfig`, validasi tipe elemen (`VALID_TYPES` + `TYPE_ALIASES`).
- `python_cad_worker/` (di Portal) — Worker Python terpisah untuk ekstraksi geometri denah/CAD.

---

## 3. Arsitektur 7 Langkah (Blueprint-First Multi-Model)

1. **Skema *Blueprint* Semantik Ketat (Tanpa Koordinat X/Y/Z Mentah)**
   - AI hanya mengeluarkan JSON ringkas: tipe atap, jumlah lantai, gaya, batas tanah & arah jalan (dari `siteConfig`), daftar ruang (`nama`, `tipe`, `targetLuas`, `zona`, `koneksi`).
   - Lebih hemat token, lebih cepat, dan aman untuk model kecil maupun besar.

2. **100% Perakitan oleh *Deterministic Solver***
   - Kode yang menghitung grid presisi di dalam poligon tanah (`siteConfig`), tembok *watertight*, kolom sudut, pintu bebas T-junction + BFS reachability (0 ruangan terkunci), jendela eksterior, atap, plafon, dan MEP otomatis.

3. **Pipeline Hibrida Upload Denah & Foto**
   - **Denah kerja / PDF / CAD:** `python_cad_worker` (OpenCV/DXF) mengekstrak garis & proporsi skala; Vision AI hanya membaca label teks & fungsi ruang.
   - **Foto bangunan (tampak depan):** Vision AI mengekstrak proporsi fasad, gaya, atap, warna/material, dan bukaan depan; interior & sisi belakang disusun logis oleh Solver mengikuti standar rumah Indonesia & luas tanah.

4. **Validation Gate + Skor Kualitas & *Auto-Repair* (1× Retry Terarah)**
   - Jalankan pemeriksaan otomatis (0 clash, 0 ruang tanpa pintu, semua di dalam kavling, atap terpasang).
   - Perbaiki dulu secara deterministik; bila masih ada kekurangan dari prompt, kirim **1× retry terarah** hanya berisi daftar errornya (bukan regenerasi penuh).

5. **Kalibrasi Prompt & *Few-Shot* per Kelas Model**
   - Model kecil/cepat/lokal: JSON schema ketat + enum terbatas + 1–2 contoh Blueprint Indonesia valid.
   - Model besar: kontrak Blueprint yang **sama persis**, dengan ruang ekstra untuk nuansa fasad, material, dan tata ruang.
   - Menjamin **batas bawah kualitas** seragam di semua model.

6. **Pratinjau Mini-Denah 2D Sebelum Apply ke 3D**
   - Tampilkan preview 2D ringan + ringkasan (luas terbangun, KDB %, jumlah ruang, status validasi) agar user bisa mengoreksi cepat (*"tukar KT 2 dan KM"*, *"carport di kanan"*) sebelum dikonversi penuh ke 3D & RAB.

7. ***Golden Benchmark* (`npm test`)**
   - 10–15 skenario standar Indonesia (Tipe 36, 45, 60, 72, Letter L, tanah hook/trapesium, 2 lantai, kos-kosan) untuk menguji konsistensi Solver pada setiap update.

---

## 4. Kontribusi Tambahan yang Sangat Bernilai

Ide pelengkap di atas 7 langkah utama yang langsung memanfaatkan mesin yang sudah ada:

1. **Unifikasi `sniDesignValidator` ke dalam *Quality Gate* AI**
   - Gunakan langsung `runSniDesignAudit()` (SNI ventilasi, PUIL 2011, PBG Septic/Toren, clash) sebagai umpan balik otomatis loop AI, bukan hanya alat cek manual.
2. **Mode *Patch-First* (Edit Inkremental) untuk Revisi User**
   - Optimalkan `applyAiPatchToProject()` yang sudah ada agar revisi kecil (*"geser jendela KT 1"*, *"tambah kanopi"*) hanya mengirim diff `add/update/remove`, hemat ±80% token dan tidak merusak bagian yang sudah diedit user.
3. **Fitur *Lock Anchor* (Elemen Dikunci User)**
   - Tandai elemen/area favorit (`locked: true`) seperti Carport, Teras, atau Pondasi agar AI wajib menjadikannya patokan *read-only* (tidak ikut digeser/dihapus).
4. **Orientasi Mata Angin & Iklim Tropis Indonesia**
   - Tambah arah Utara/kompas di `siteConfig` agar Solver otomatis meletakkan zona servis/KM/gudang di sisi barat (penahan panas sore), ruang tidur/keluarga di sisi sejuk dengan *cross ventilation*, serta *overstek* atap lebih lebar di sisi panas/muka jalan.
5. **Validasi *Budget-Aware* (AI Mengikuti Target Dana User)**
   - Hubungkan `rabCalculator.js` / `budgetEngine.js` ke AI: jika user menulis *"budget Rp 350 juta"*, sistem menyesuaikan luas terbangun, kelas material, dan jenis atap sekaligus menampilkan perbandingan `Estimasi RAB vs Target Budget`.
6. **Mode *Design Critic* Opsional (2-Pass untuk Pro/Enterprise)**
   - Setelah Solver merakit Blueprint, jalankan 1× review singkat khusus kualitas arsitektur (privasi kamar, alur basah-kering dapur/KM, estetika fasad). Model kecil/offline tetap 1-pass agar cepat.
7. ***Explainable AI Trace Log* di Dalam Chat**
   - Tampilkan ringkasan singkat otomatis di pesan chat hasil generate (contoh: `✓ 0 clash • ✓ 0 ruang tanpa pintu • ✓ Pintu KM digeser 0.35m hindari T-junction • ✓ Ventilasi 12.4% (SNI Pass)`). Memudahkan kepercayaan user & debugging lintas provider.
8. **Kalibrasi 2-Titik untuk Upload Denah/Foto**
   - Opsi cepat sebelum analisis gambar: user menarik garis di 1 dinding yang diketahui ukurannya (mis. `3.0 m`). Mengurangi mayoritas error skala tanpa setup rumit.
9. **Fallback Skeleton dari `indonesiaHouseTemplates.js`**
   - Bila model AI gratis/kecil tetap gagal menghasilkan JSON valid setelah 1× *auto-repair*, gunakan kerangka tipologi terdekat dari `indonesiaHouseTemplates.js` + `offlineArchitectBrain.js` agar user tidak pernah menemui jalan buntu / layar error kosong.

---

## 5. Rencana Prioritas Bertahap (Draft — Belum Dieksekusi)

- **Tahap 1:** Strict Blueprint Schema + Unifikasi `sniDesignValidator` + `Auto-Repair` 1× retry + Trace Log di chat.
- **Tahap 2:** Routing *Patch-First* (`applyAiPatchToProject`) + *Lock Anchor* + Fallback Template.
- **Tahap 3:** Pratinjau Mini-Denah 2D + revisi cepat sebelum Apply ke 3D + *Budget-Aware*.
- **Tahap 4:** Pipeline Hibrida `python_cad_worker` + Vision AI + Kalibrasi skala 2-titik.
- **Tahap 5:** Orientasi mata angin/iklim tropis + Golden Benchmark (`npm test`).

---

## 6. Catatan Tambahan: Foto Asli ke 3D & Standar Visual "Dollhouse" vs BIM

### A. Realita: Bisakah Foto Asli Ditiru 100%?
- **Tidak bisa 100% persis** hanya dari **1 foto asli**, karena batas fisik & informasi:
  - **Sisi tersembunyi (*occlusion*):** belakang rumah, dinding samping, atap belakang, ruang dalam, struktur, dan jalur MEP tidak terlihat di foto depan.
  - **Distorsi perspektif kamera:** sudut foto membiaskan panjang/lebar; tanpa minimal 1 ukuran acuan (mis. lebar muka tanah `siteConfig` atau tinggi pintu ~2.1 m), skala bersifat estimasi.
- **Target realistis terbaik:**
  - **1 foto depan saja:** ~70–85% mirip pada **gaya, ritme fasad, atap, warna, dan bukaan depan**; bagian dalam & belakang disusun logis oleh Solver.
  - **Multi-foto (depan + samping + belakang) + lebar tanah:** jauh lebih akurat untuk selubung luar bangunan.
  - **Kombo terbaik (1 foto fasad + 1 denah 2D):** denah mengunci tata ruang & dimensi akurat, foto mengunci gaya fasad, material, warna, dan atap.

### B. Kenapa Video 3D Lain Terlihat Sangat Detail ("Dollhouse" / Banyak Geometri)?
Perlu membedakan **2 jenis teknologi** yang sering tampak serupa di video:
1. **Dollhouse BIM / Prosedural Detail (Cocok & Bisa Ditiru/Dilewati 3D-PR4Y)**
   - Dinding bersih, plafon/atap bisa disembunyikan (*cutaway*), *wall cap* gelap tajam, bayangan lembut (*ambient occlusion*), set furnitur interior rapi, aksen fasad (kisi-kisi/louver, batu alam, listplank, tali air, planter box, kanopi kaca).
   - Tetap **100% editable**, ringan, presisi untuk **RAB, DED A3, MEP, dan SNI**.
2. **AI Image-to-3D Mesh / Photogrammetry / Gaussian Splatting** (mis. Tripo, Meshy, Trellis, Hunyuan3D)
   - Sangat mirip secara visual dari luar (~85–95%) karena menghasilkan ribuan–jutaan *triangle mesh* bebas.
   - **Kelemahan fatal untuk BIM:** bukan objek dinding/pintu/lantai yang bisa digeser, tidak akurat untuk ukur ulang, tidak bisa menghasilkan DED A3, tidak terhubung ke kalkulasi RAB, clash detection, maupun MEP.

### C. Strategi Hibrida Terbaik untuk 3D-PR4Y (Meniru Lebih Bagus Tanpa Kehilangan Fungsi BIM)
1. **Photo-to-BIM Facade Recipe (Core 3D-PR4Y)**
   - Vision AI membaca foto asli lalu mengekstrak *resep fasad & gaya*: bentuk & kemiringan atap, jumlah lantai, ritme/rasio bukaan jendela & pintu, palet warna/material, aksen batu alam/kayu/kisi-kisi, kanopi, railing, dan carport.
   - Solver merakit elemen BIM asli di atas `siteConfig` (bukan mesh mati).
2. **Aksen & Ornamen Hibrida (`.GLB` Opsional)**
   - Khusus ornamen fasad melengkung, pagar artistik, patung, atau furnitur custom yang sulit dibuat dari kotak parametrik → gunakan `.GLB` (hasil `PR4Y Prop Studio` atau AI Image-to-3D eksternal) sebagai elemen `glbmodel` pendukung.
   - Struktur utama (dinding, lantai, kolom, balok, pintu, jendela, atap, MEP) **tetap 100% BIM parametrik**.
3. **Upgrade Visual Preset "Dollhouse" (Rencana Kualitas Tinggi)**
   - Mode **Dollhouse Cutaway**: atap otomatis sembunyi + *cap* atas dinding rapi gelap/bersih + kontras tepi halus.
   - **Auto-Furnish Paket Ruang**: sofa + meja + karpet + TV wall (R. Tamu), tempat tidur + nakas + gorden (KT), kitchen set/island (Dapur), shower kaca + vanity (KM) yang otomatis ter-snap ke dinding.
   - **Layer Detail Fasad Otomatis**: listplank, tali air, *overstek*, batu alam, kisi-kisi kayu/aluminium, planter box & tanaman, serta pencahayaan interior hangat (*warm glow*).
   - **Peran AI Render / Image-to-Image (Opsional):** untuk presentasi fotorealistik klien, gunakan sudut kamera BIM yang sudah tepat sebagai acuan *ControlNet/render* — sehingga geometri tetap patuh 100% ke BIM, bukan berhalusinasi.

---

## 7. Catatan Tambahan: Upload Paket PDF Lengkap dari Klien (Teks + Denah + Tampak + Potongan + RAB)

### A. Apakah Bisa?
**Sangat bisa** — bahkan **jauh lebih akurat** daripada 1 foto atau 1 gambar denah saja, karena data lintas halaman saling melengkapi:
- **PDF Vektor/Digital** (hasil ekspor AutoCAD, Revit, SketchUp, Word/Excel): garis, teks, angka dimensi, dan tabel bisa dibaca langsung sebagai data eksak (**bukan** sekadar piksel buram).
- **PDF Scan / Raster** (hasil scan/foto kertas): diproses per halaman dengan OCR + OpenCV garis (`python_cad_worker`) + Vision AI.

### B. Alur *3-Stage PDF Packet Ingestion* (Agar Konsisten di Semua Model AI)
> **Jangan kirim 1 PDF 20 halaman sekaligus ke 1 prompt AI** (boros token, bikin model kecil/besar bingung, mudah kehilangan detail).

1. **Tahap A — Pemisahan & Klasifikasi Halaman (*Page Classifier*)**
   Pecah PDF per halaman (di server `python_cad_worker` atau `pdf.js` bertahap) lalu beri tag otomatis:
   - `SITE_PLAN / SITUASI` → bentuk tanah, batas kavling, arah jalan (`siteConfig`).
   - `DENAH` (L1, L2, Atap) → tata ruang, pintu, jendela, dimensi.
   - `TAMPAK` (Depan, Samping, Belakang) → *Facade Recipe* (gaya, atap, warna, kanopi, kisi-kisi).
   - `POTONGAN` (A-A, B-B) → tinggi lantai-ke-lantai, elevasi `floorLabels`, tinggi tembok, kemiringan atap, kedalaman pondasi.
   - `MEP` → titik lampu, saklar, MCB, pipa air bersih/kotor.
   - `TEKS / RKS / KAK / SPEK` → permintaan klien, target budget, spesifikasi material (keramik, atap, kusen, cat).
   - `TABEL BOQ / RAB` → acuan harga/item/volume jika disertakan klien.

2. **Tahap B — Ekstraksi Terpisah per Jenis Halaman**
   - `TEKS / RKS / TABEL`: ekstrak teks/tabel langsung (lossless via Python `PyMuPDF` / `pdfplumber`) → ringkas menjadi `specSheet` JSON.
   - `DENAH`: vektor PDF / OpenCV (`python_cad_worker`) + Vision AI label ruang.
   - `POTONGAN`: ekstrak tinggi level, kemiringan atap, dan elevasi lantai.
   - `TAMPAK`: ekstrak profil gaya, material, warna, dan ritme bukaan.

3. **Tahap C — *Cross-Check* Silang + Gabung ke 1 Master Blueprint**
   - Gabungkan semua hasil menjadi **1 Master Blueprint tervalidasi** untuk dirakit oleh *Deterministic Solver* (`aiConstraintEngine.js`, `sniDesignValidator.js`, `floorLabelEngine.js`, `mepPropertyCatalog.js`).
   - **Deteksi konflik otomatis antar halaman** — contoh: *denah L1 menunjukkan 3 kamar, tapi KAK tertulis 4 kamar*, atau *lebar tanah di gambar 7 m tapi di teks 8 m*. Tampilkan checklist konflik singkat agar user cukup 1 klik memilih sumber yang benar sebelum Apply ke 3D.

### C. Estimasi Akurasi Realistis
- **PDF Vektor (ekspor CAD/BIM/Office):** ~85–95% untuk teks, spek, dimensi, dan struktur dasar.
- **PDF Scan Bersih:** ~75–85% jika garis & angka ukuran terbaca jelas.
- **PDF Scan Miring / Tulisan Tangan / Buram:** tetap membutuhkan **kalibrasi skala 2-titik** & review cepat di *Mini-Denah 2D* sebelum Apply ke 3D.

### D. Pengamanan Hosting & Kinerja (Termasuk cPanel CloudLinux)
- Batasi ukuran/jumlah halaman per proses atau proses **bertahap per halaman** (queue ringan) agar RAM & `NPROC` tetap aman.
- **R2 / Cloud Sync** untuk PDF klien tetap terkunci bagi member **Pro / Enterprise** (mode Offline tetap memproses lokal tanpa R2).
- Kandidat modul di `python_cad_worker/` (tambahan nanti, belum dipasang sekarang): `PyMuPDF` (`fitz`) untuk render halaman + ekstrak teks/vektor, dan `pdfplumber` untuk tabel BOQ/RAB/RKS.
- **Tambahan untuk Tahap Roadmap:** jadikan *PDF Packet Ingestion* sebagai **Tahap 4B** (melengkapi Tahap 4 Pipeline Hibrida `python_cad_worker` + Vision AI).

---

## 8. Catatan & Spesifikasi: Galeri Template Bangunan Terpadu (Admin-Managed)

- Satukan 2 menu template di **Menu Pro** (`Galeri Template Bangunan` dan `Template Rumah Lengkap + Furnitur`) menjadi **1 menu terpadu** dengan filter kategori: **Rumah, Ruko / Toko, Kos / Kontrakan, Gedung, Komersial, Lainnya**.
- **Admin Panel** dapat **menambah, mengedit, menyembunyikan/menghapus, dan mengunggah JSON proyek 3D** untuk memperbaiki/menambah template langsung dari backend (`data/building-templates.json`, aman tanpa migrasi Prisma di cPanel).
- **Isolasi Sisi Klien:** Saat klien memilih template, editor selalu memuat **salinan independen (`deep clone`)** ke ruang kerja klien. Klien bebas mengedit dan menyimpan ke penyimpanan pribadi (IndexedDB / Cloud Member / `.json` lokal) **tanpa pernah mengubah template sistem/admin**.

> **Catatan Deployment:** Belum ada build ZIP pada tahap ini sesuai instruksi. Status produksi tetap mengikuti kunci lisensi (`LOCAL_DEV_UNLOCK_ALL = false`) dan R2/Cloud Sync khusus Pro/Enterprise.
