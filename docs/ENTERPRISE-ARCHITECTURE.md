# Arsitektur Mode Enterprise (`3D-PR4Y Enterprise Plugin`)

> Dokumen catatan skema (dibuat sebelum implementasi penuh mesin grafis & aktivasi Enterprise).

## 1. Tujuan Produk
- Tetap menggunakan **1 core editor** 3D-PR4Y (`useBimStore`, Wall/Door/Window/Roof/Stair/Pool/MEP, AI Architect, RAB/AHSP, Clash Detection, DED A3).
- Dropdown **`Mode ▾`** di header atas (`RibbonToolbar.jsx`) memuat 3 opsi:
  1. **`3D Biasa`** — Gambar kerja ringan (default, gratis).
  2. **`V-Ray`** — Mode `Cinema V-Ray` (`Arsitektur` | `Struktur`, 12 teknik rendering).
  3. **`Enterprise`** — Plugin grafis nyata premium berlisensi tunggal per perusahaan (branding orisinal **`PR4Y Studio` / `PR4Y Enterprise`** — tanpa memakai nama pihak ketiga).

## 2. Model Distribusi Plugin per Pembeli
Setiap pembeli berbayar menerima **1 file ZIP plugin unik** untuk dipasang secara internal di aplikasi mereka:
- **Jalur A (Lokal / Developer):** Diletakkan ke folder `public/enterprise/` (otomatis terdeteksi lewat `fetch('/enterprise/manifest.json')`).
- **Jalur B (Opsional Ramah Non-Teknis):** Drag & drop file `.enterprise.zip` langsung ke modal aktivasi → disimpan lokal di `IndexedDB`.

> **Catatan keamanan:** Folder `public/enterprise/` harus ditambahkan ke `.gitignore` agar aset & lisensi pembeli tidak pernah ter-push ke repository publik GitHub.

### Struktur Paket `public/enterprise/`
```
public/enterprise/
├── manifest.json            # Versi plugin, daftar HDRI/tekstur/model/preset
├── license.json             # Lisensi unik bertanda tangan digital (per pembeli)
├── branding/
│   └── logo.png             # Logo perusahaan pembeli (Welcome banner + Kop DED/RAB)
├── hdri/                    # HDRI studio/langit HD (.hdr)
├── textures/                # Tekstur PBR HD (albedo, normal, roughness, AO 1K–2K)
├── models/                  # Model .glb premium (pintu, jendela, furnitur, sanitair, lampu)
└── presets/                 # Konfigurasi JSON pencahayaan & material PR4Y Studio
```

## 3. Skema Lisensi Tunggal Offline (`ECDSA P-256`)
- **Generator pribadi (di luar GitHub):** Menyimpan **Private Key**, membuat `license.json` unik per pembeli:
  - `licenseId` (unik per ZIP)
  - `companyName` (nama perusahaan pembeli — otomatis mengisi Welcome Message + Kop DED A3 & RAB)
  - `welcomeMessage` (pesan sambutan eksklusif)
  - `tier`: `"enterprise"`
  - `issuedAt` / `expiresAt`
  - `signature` (tanda tangan digital)
- **Aplikasi utama (aman di GitHub):** Hanya menyimpan **Public Key** untuk memverifikasi `license.json` secara **100% offline** lewat Web Crypto API.

## 4. Rencana Layer Grafis Nyata (`src/enterprise/` — Lazy Loaded)
Dimuat via dynamic `import()` hanya ketika lisensi Enterprise valid (0 beban pada `3D Biasa` dan `V-Ray`):
1. **Beveled Smart Walls** — Sudut miter mulus dengan *micro-bevel* penangkap highlight cahaya.
2. **Dual-Finish Walls** — Sisi interior & eksterior dapat memakai material/warna berbeda.
3. **Deep Opening Reveals** — Ketebalan kusen, ambang (*sill*), dan rongga pintu/jendela nyata.
4. **Auto-Upgrade `.glb` Mesh** — Mengganti mesh sederhana secara otomatis dengan aset HD dari `public/enterprise/models/` tanpa memutus data dimensi & RAB.
5. **Dirty-Node Scene Registry** — Memperbarui hanya mesh elemen yang berubah agar tetap mulus 60 FPS.
6. **White-Label Company Welcome** — Modal/toast sambutan dengan logo & nama perusahaan pembeli.
7. **Target Engine:** Dimulai di atas **WebGL2 (`Three.js r169`)** agar 100% stabil di semua browser & kompatibel penuh dengan stack React 18 / R3F 8; migrasi `WebGPURenderer` dapat menjadi fase terpisah di masa depan.

## 5. Catatan Keputusan Website Portal Terpisah (Belum Dibangun)
- **Editor 3D-PR4Y (`3D Biasa` / `V-Ray` / `Enterprise`)** tetap memakai **Vite 6 + React 18 + R3F 8 + Three.js r169 WebGL2** agar cepat, ringan, bebas konflik SSR, dan tetap bisa menghasilkan `dist/` statis.
- **Website Next.js terpisah (`3dpr4y-web/` — rencana nanti, belum dibangun)** khusus untuk *landing page*, akun pembeli, checkout pembayaran, manajemen lisensi tunggal, dan download ZIP plugin Enterprise.
- **Integrasi WebGPU Opsional (rencana masa depan)**: bila diperlukan, dapat dijalankan sebagai *micro-app/iframe* terpisah dengan bridge `postMessage` agar tidak bentrok dengan stack WebGL2 utama.
- **Katalog GLB GitHub**: `assetUpgrader.js` otomatis memindai repo publik `roryrockinland/3D-PR4Y` branch `main` (`public/models/doors`, `windows`, `furniture`, `sanitair` + fallback alias `Door`/`Window`) serta manifest lokal `/enterprise/manifest.json`.

## 6. Checklist Implementasi
- [x] Dropdown `Mode ▾` (`3D Biasa` | `V-Ray` | `Enterprise`) di `RibbonToolbar.jsx`
- [x] Mode `Enterprise` dibuka sementara tanpa kunci/lisensi (status **DEV**) untuk masa pengembangan
- [x] Menghapus semua penyebutan nama pihak ketiga & mengganti menjadi **`PR4Y Studio`**
- [x] Modul **`src/enterprise/`** Tahap 1 lengkap (lazy-loaded code-split):
  - [x] `index.js`, `sceneRegistry.js`, `materialLibrary.js`
  - [x] `EnterpriseStage.jsx` (WebGL2 High-Grade, MSAA 2×/4×, 2K/4K shadows, grid fix `viewMatrix * wp`, HDRI loader + fallback)
  - [x] `wallBuilder.js` (plint/skirting, cornice, corner micro-bevel beads, dual-finish interior/eksterior)
  - [x] `openingBuilder.js` (deep reveal liner, profiled frame/casing, window sill, door threshold)
  - [x] `assetUpgrader.js` (auto-load `.glb` GitHub `roryrockinland/3D-PR4Y` + lokal `/enterprise/models/` & upgrade material PBR/Glass)
  - [x] `EnterpriseWallOverlays.jsx` & `EnterpriseHud.jsx` (docked kiri atas, tombol `Dual` & `Sync GLB`)
- [x] Manifest lokal `public/enterprise/manifest.json` & `.gitignore` (`public/enterprise/`)
- [x] **Tahap A — Bridge, Peringatan & Cek WebGPU:**
  - [x] `bridgeProtocol.js` (kontrak `postMessage` 2-arah `PR4Y_INIT` / `PR4Y_SYNC_STATE` / `PR4Y_SELECT_ELEMENT` / `PR4Y_VIEWER_ERROR`, `checkWebGpuSupport()`, `probeEnterprisePackage()`)
  - [x] `EnterpriseWarningModal.jsx` (peringatan larangan redistribusi ZIP plugin, status WebGPU GPU, deteksi `/enterprise/manifest.json` & `/enterprise/index.html`, tombol `WebGL2 High-Grade` & `WebGPU Viewer`)
  - [x] `EnterpriseIframeHost.jsx` (host iframe terintegrasi + fallback otomatis bila WebGPU error)
- [ ] **Tahap B — Viewer WebGPU Terpisah** (`e:\project\3D-PR4Y-Enterprise-WebGPU\` → static build disalin ke `public/enterprise/`)
- [ ] **Tahap C — Lisensi Tunggal Perusahaan (`ECDSA P-256`)** (generator CLI pribadi di luar repo + dekripsi/verifikasi `license.json` + logo & `companyName` welcome banner)
