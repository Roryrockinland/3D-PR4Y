# 3D-PR4Y — 3D Architectural BIM, RAB, DED A3 & AI Render Studio (v35.0)

**Software Developer & System Architect by Rory Prayana**
- Instagram: **@RORYROCKINLAND** (`https://instagram.com/RORYROCKINLAND`)
- Facebook: **Rory Prayana**
- Email: **roryprayana@yahoo.co.id**
> *"Contact saya jika ingin menambahkan sesuatu yang mungkin kurang dari software saya ini."*

## Fitur Baru di v35.0 — Mesin Atap 3D Presisi (Limas 45°, Pelana, Miring Depan + 10 Seng & 6 Genteng + 3 Rangka), Exploded View 3D Section Cut & Fix Artefak Cinema V-Ray
1. **Mesin Atap 3D Presisi & Kontroler Lengkap (`sengRoofCatalog.js`, `SengRoof3DMesh.jsx`, `PropertiesPanel.jsx`):**
   - Menerapkan rumus strip kolom eksak `vMax(u)` + split-normal kaku pada **Limas 45° (Hip)**, **Pelana 2 Sisi (Gable)**, dan **Miring 1 Sisi (Menghadap Depan `+Z` + Bovenlight)** sehingga seluruh gelombang lurus simetris, duduk menempel tembok 0 celah (*zero-gap*), dan sopi-sopi tertutup solid.
   - Mendukung **10 Jenis Seng Kaku 3D** + **6 Jenis Genteng 3D** (*Morando, Beton Flat, Keramik Glazur, Keramik Matte, Bitumen Sirap, uPVC*) dengan pengaturan **Glossy vs Doff**, **12 warna**, **3 Material Struktur Rangka** (*Baja Ringan Kanal-C, Kayu Solid Kamper/Jati, Baja WF*), dan **4 Mode Inspeksi** (*Solid Tertutup 100%, Cutaway 50%, X-Ray Atap, Rangka Saja*).
2. **Exploded View pada 3D Section Cut (`explodeViewEngine.js`, `SectionCutHud.jsx`, `BimElement.jsx`):**
   - Di dalam kontrol **3D Section Cut**, aktifkan **Exploded View** untuk membongkar seluruh lapisan bangunan (*Pondasi, Pelat Lantai, Dinding, Kolom, Balok Ring, Plafon, Rangka Kuda-Kuda Atap, & Penutup Atap*) dengan slider `0%–100%`, tetap menampilkan **semua material bangunan + struktur rangka & besi tulangan** secara utuh tanpa mengubah koordinat asli model.
3. **Perbaikan Artefak Cinema V-Ray & Kanopi Ganda (`RealisticRenderRig.jsx`, `familyEngine.js`):**
   - Memperbaiki *overrideMaterial* pada `GTAOPass` & mengunci `ContactShadows` pada elevasi tanah agar **tidak ada lagi objek hitam seperti kaca di atas atap** pada mode Cinema / V-Ray.
   - Memperbarui **`Kanopi Kaca Rangka Baja`** menjadi rangka baja keliling berlubang 4 batang dengan 1 lembar kaca tempered rapi di tengah (menghilangkan 2 bidang bertumpuk).

## Ringkasan v34.2 — Penempatan Arsitektural Cerdas (`Tempel`), Properti Spesifik Tiap Elemen & Fix 9 Import
1. **Perbaikan 9 Import Hilang di `useBimStore.js` & Audit 91 File Bersih:**
   - Memperbaiki seluruh import (`solveMultiWallCornerJoins`, `miterConsecutiveChainWalls`, `getWallEndpoints2D`, `getMouldingMeta`, `computeMouldingPathLength`, `getElectricityMeta`, `getPvcPipeMeta`, `computeWallSurfaceSnap`, `getSengRoofMeta`) — **0 missing import, 0 undefined constant, 0 TDZ, 0 circular import**.
2. **Tombol `Tempel` Cerdas Sesuai Fungsi & Lokasi Bangunan (SNI & PUIL 2011):**
   - Seluruh tombol **`Tempel Tembok`** di panel Property diganti menjadi **`Tempel`** dengan logika penempatan otomatis:
     - **Atap Seng (`Seng 3D`):** Jika Atap sedang dipilih (atau diklik), langsung mengganti bahan atap tersebut menjadi **Seng / Spandek Gelombang 3D**; jika kanvas kosong, otomatis memasang atap seng tepat di atas dinding.
     - **Lampu (`ELECTRICITY`):** Lampu ruangan (Neon TL T8, Neon Double, LED Batten, Cove LED) otomatis menempel rata **di bawah Plafon** menghadap ke bawah; MCB (`+1.65m`), Saklar/Stop Kontak (`+1.20–1.50m`), Sconce & Sorot menempel di **Dinding**.
     - **Kabel Listrik (`Inbow` vs `Outbow`):** Default **Inbow** (tersembunyi rapi di dalam rongga atas plafon & dinding, langsung menyala terlihat saat **X-Ray** atau memilih item listrik), dengan tombol ganti cepat **`Kabel: Inbow | Outbow`**.
     - **12 Jenis Lis Bangunan:** Otomatis menempel di posisi semestinya (**Pertemuan Plafon**, **Kaki Dinding/Plint**, **Tengah Dinding**, atau **Fasad Luar**).
3. **Perbaikan Panel Properti Kiri Spesifik untuk Setiap Elemen (`PropertiesPanel.jsx`):**
   - **Cat, Aci Semen & Tekstur PBR 3D** kini HANYA tampil untuk **Dinding** (tidak lagi muncul di Atap, Lantai, Plafon, Pintu, Jendela, Kolom, Balok, Pondasi, Tangga, MEP, atau Ruang).
   - **Atap** kini menampilkan **Bahan Penutup Atap (Genteng vs 10 Tipe Seng Gelombang 3D)**, ketebalan BMT SNI, warna, & rangka kuda-kuda; serta ditambahkan kartu properti khusus untuk **Kolom/Balok (SNI 2847:2019)**, **MEP Pipa/Duct**, **Listrik (Plafon/Dinding + Kabel NYM)**, & **Zona Ruang**.

## Ringkasan v34.0 — 10 Jenis Atap Seng Gelombang 3D (Exterior), Katalog Aset di Annotate, Tombol Property & Header Rapi
1. **10 Jenis Atap Seng, Spandek, Galvalum & Genteng Metal 3D (`sengRoofCatalog.js` & `SengRoof3DMesh.jsx`):**
   - Masuk ke kelompok **`Property Exterior`** lengkap dengan gelombang 3D asli berketebalan + rangka baja ringan + blueprint 2D/3D: *Seng Bulat (BJLS), Spandek 5 (Zincalume), Spandek 9, Trimdek High-Rib, Kliplok Standing Seam, Spandek Pasir, Genteng Metal Berpasir, Seng Lengkung (Crimp Curve), Seng Bening (Skylight), & Spandek Thermal*.
2. **Aset 2D & 3D Terdokumentasi di Annotate + Tombol `Property` di Sebelah Kanan Annotate:**
   - Seluruh aset 2D & 3D (*10 Atap Seng, 9 Listrik/Neon/LED, 12 Lis Bangunan, 6 Pipa PVC & Custom*) terdokumentasi di **Annotate** (jendela deskripsi tools).
   - Tombol **`Property`** ditempatkan langsung di sebelah kanan **`Annotate`** di header atas untuk membuka daftar lengkap **Interior & Exterior** di panel kanan, serta bar header atas dirapikan agar lebih ringkas & terstruktur.

## Ringkasan v33.0 — Pilihan Mode Grafik Project Baru (3D Biasa vs Realistik Sinematik Cinema / V-Ray Look) + Peringatan GPU
1. **Pilihan Kualitas Grafik 3D saat Membuat Project Baru (`NewProjectModal.jsx`):**
   - **1. Gambar Kerja 3D Biasa (Standar & Ringan):** Cepat & hemat GPU untuk laptop standar dan drafting presisi.
   - **2. Realistik Tingkat Sinematik (Cinema / V-Ray Look):** Dilengkapi **kotak peringatan GPU** bahwa mode ini memerlukan GPU kinerja lebih tinggi (disarankan Dedicated GPU & WebGL 2.0), dan dapat dialihkan kapan saja di Toolbar Atas (`Cinema V-Ray` ↔ `3D Biasa`) maupun tab **Dana** panel kanan.
2. **Mesin Post-Processing Sinematik / V-Ray Tingkat Lanjut (`RealisticRenderRig.jsx`):**
   - **Procedural Architectural V-Ray HDRI Studio + Sky Dome IBL** (`PMREMGenerator`), **WebGL2 MSAA HalfFloat `EffectComposer`**, **`GTAOPass`** (Ground-Truth Ambient Occlusion untuk bayangan lembut realistis di setiap sudut dinding/lantai/plafon/lis), **`UnrealBloomPass`** (pendar cahaya halo pada lampu Neon TL, LED Batten, Cove LED, Sconce & kilap matahari), **Custom GLSL V-Ray Filmic Color Grading + Micro-Sharpen + Vignette**, **`OutputPass` (ACES Filmic)**, **`ContactShadows`**, serta **Bayangan 4K (`4096×4096`) + Pencahayaan 3-Titik Arsitektural**.

## Ringkasan v32.0 — Multi-Measure Distance + Hapus per Garis & DED A3 Profesional Standar Handover Civil Engineering
1. **Multi-Measure Distance (`M1, M2, ...`) + Hapus Satuan & Hapus Semua:**
   - Dapat mengukur banyak titik/bentang sekaligus di 3D (termasuk klik langsung antar dinding/kolom/lantai!) maupun 2D tanpa menghapus garis ukur sebelumnya.
   - Setiap garis ukur dilengkapi label **`M1`, `M2`, ...** dengan tombol hapus satuan **`×`** langsung di kanvas 3D, Denah 2D, & HUD kiri, plus **`Hapus Semua`** dan tersimpan otomatis dalam file project.
2. **Garis Measure Otomatis Tampil pada DED A3:**
   - Seluruh garis ukur lapangan (`M1, M2, ...`) tampil rapi sebagai garis dimensi verifikasi pada **ARS-01 (Site Plan), ARS-02 (Denah Lantai), ARS-03 (Tampak 4 Sisi), ARS-04 (Potongan), STR-01 (Struktur), & MEP-01 (MEP)** lengkap dengan tabel koordinat & jarak di **ARS-07**.
3. **DED A3 Profesional Siap Serah Terima ke Civil Engineering (Hitam Putih / Grayscale Default + Opsi Berwarna):**
   - Standar **FOR CONSTRUCTION (DED)** dengan kop gambar pengesahan 3 pihak (*BIM Drafter | Civil Eng. | Principal Architect*) dan acuan **SNI 2847:2019, SNI 1729:2020, & PUIL 2011**.
   - **Mode Default Hitam Putih / Grayscale CAD** untuk pencetakan teknis tajam, dengan toggle instan **`Hitam Putih (CAD) | Berwarna`** di Studio DED A3.
   - **Lembar Baru `ARS-07` (`SPESIFIKASI WARNA 3D, MATERIAL & TABEL UKUR` — `a3ColorSpecEngine.js`):** Menjabarkan secara tertulis nama warna 3D + Kode HEX + finishing (cat/acian/PBR/keramik/marmer/granit/resin/aluminium/kaca/listrik/pipa) serta instruksi konstruksi spesifik untuk tim Civil Engineering pada setiap objek bangunan.

## Ringkasan v31.0 — Property Interior & Exterior Lengkap (12 Lis Auto-Miter, ELECTRICITY + Auto-Kabel, Pipa PVC) & Upgrade Grafik 3D Realistis (HDR IBL + ACES Filmic)
1. **Pengelompokan `Property Interior` & `Property Exterior` + Kartu Blueprint `[2D | 3D]`:**
   - Tab **`Prop`** di panel kanan kini dikelompokkan rapi menjadi **`Property Interior`** dan **`Property Exterior`** dengan sub-filter (`Semua | Lis | Listrik | Pipa | Custom`).
   - Setiap kartu menampilkan gambar **Blueprint 2D** & **Model 3D** dengan tombol kecil **`[2D | 3D]`** tepat di kanan atas gambarnya.
2. **12 Jenis Lis Bangunan Auto-Miter (`mouldingCatalog.js`), 9 Item `ELECTRICITY` + Auto-Kabel (`mepPropertyCatalog.js`), & 6 Item Pipa Peralon PVC:**
   - Seluruh lis, lampu neon putih lurus/LED, Box MCB, saklar/stop kontak, T-Dus, dan pipa peralon/fitting/keran otomatis **menempel rata pada permukaan tembok (*wall-snapping*)** saat diklik di 3D maupun 2D.
   - Pemasangan item **`ELECTRICITY`** otomatis menarik **kabel listrik ortogonal 90° + klem + T-Dus**, menyalakan cahaya `pointLight` realistis saat **Lampu ON**, serta menghitung **Total Watt, MCB Ampere, & Panjang Kabel (`m'`)** secara real-time.
3. **Upgrade Grafik 3D Realistis (`RealisticRenderRig.jsx` + `meshPhysicalMaterial`):**
   - Menerapkan **HDR Studio IBL (`PMREMGenerator` + `RoomEnvironment`)** + **`ACESFilmicToneMapping`** + **`meshPhysicalMaterial` Clearcoat** pada lantai marmer/granit/resin sehingga logam aluminium, stainless, kaca, keramik marmer/resin, dan lampu menyala tampil jauh lebih realistis tanpa menambah beban dependensi eksternal.

## Ringkasan v30.0 — Keramik/Marmer/Granit/Resin Lantai, Studio Edit Property Manual (`Prop`), Panel Property Custom & Perbaikan Visual 3D
1. **Keramik, Marmer, Granit & Resin Lantai (14 Jenis + 7 Bentuk Pola — `floorTileStudio.js`):**
   - 14 jenis finishing PBR 512×512 (Marmer Carrara/Nero/Emperador/Crema, Granit Abu/Black Galaxy/Krem, Resin Epoxy Mutiara/Ocean Metallic/Terrazzo, Keramik Terakota/Kayu/Slate/Mozaik) + 7 bentuk pemasangan (*Persegi, Diagonal 45°, Subway, Herringbone, Hexagon, Octagon+Dot, Seamless*), skala, kilap, warna nat & sinkron RAB.
2. **Edit Property Manual (`Prop` — Split 2 Petak Kanan-Kiri ala Revit Family Editor):**
   - Tombol singkat **`Prop`** di sebelah kanan `3D | 2D | Split` membuka kanvas kosong 2 petak (**Kiri: 3D Interactive Preview + kamera 7 arah** & **Kanan: 2D Orthographic Sketch tampak Atas/Depan/Belakang/Samping Kiri/Samping Kanan/Bawah**).
   - Pilih ruang lingkup **Interior / Exterior**, 12 material (*Aluminium, Kayu Solid, Triplek, Besi Hollow, Stainless Steel, Kaca Tempered/Smoke, Keramik/Marmer, Granit/Beton, HPL, Kuningan*), bentuk (*Kotak, Pipa, Kerucut, Cincin*), gambar lemari/objek custom, & atur Panjang × Tinggi × Lebar presisi.
3. **Tab `Property Custom` di Panel Kanan + Deskripsi Tools + Save/Load Penuh + 2D Detail:**
   - Seluruh property custom tampil di tab **`Prop` (Property Custom)** panel kanan, terdokumentasi di **Deskripsi Tools**, tersimpan otomatis dalam file project (`.3dpr4y.json` & semua format export), dapat langsung dipasang di **3D**, dan tampil detail tiap komponennya di **2D Floor Plan**.
4. **Perbaikan Anti-Kedip (Z-Fighting) Lantai 3D & Hide Label Ruang Utama:**
   - Memisahkan elevasi & *polygonOffset* antar pelat lantai, zona ruangan, grid, dan terrain serta memperbaiki *camera near/far* & *shadow normalBias* agar lantai 3D bebas kedip saat menggeser kamera.
   - Seluruh label `<Html>` 3D kini memakai `zIndexRange={[5, 0]}` dan otomatis tersembunyi saat menu/modal terbuka, ditambah centang **`Tampilkan Label Ruang (3D)`** untuk menyembunyikan/menampilkan label ruang kapan saja.

## Ringkasan v29.0 — Railing Besi Atas Tembok (6 Tipe), Pintu/Jendela Kosong, Fix Elevasi ARS-03 & Suntikan Anggaran
1. **Railing / Pagar Besi di Atas Tembok (`wallRailingGeometry.js` + `WallTopRailingMesh.jsx`):**
   - 6 pilihan jenis besi/railing yang bisa dipasang langsung di atas dinding datar maupun lengkung: *Pagar Besi Vertikal Minimalis*, *Railing Besi Horizontal Modern*, *Railing Balkon Kaca + Stainless*, *Besi Tempa Klasik (Tombak + Cincin)*, *Kombinasi Besi + Kisi Kayu WPC*, dan *Panel Besi Laser-Cut Industrial* — lengkap dengan 6 warna besi, slider tinggi (`0.35–1.80 m`), kerapatan besi, RAB, export 3D, & gambar kerja ARS-03.
2. **Pintu Kosong & Jendela Kosong (`empty_opening`, `empty_arch`):**
   - Bukaan pintu tanpa daun (*persegi* & *lengkung archway*) serta lubang jendela kosong tanpa kaca/daun, memotong dinding secara bersih dengan opsi lis kusen tipis opsional.
3. **Perbaikan DED A3 `ARS-03` (Tampak Depan, Belakang, Samping Kiri & Kanan):**
   - Menerapkan *Painter's Algorithm Depth Sorting* sejati sehingga seluruh elemen (dinding, pintu/jendela terikat, kanopi, railing atas tembok, kaca curtain wall, & atap) diurutkan dari paling jauh ke paling dekat—objek sisi depan tidak lagi bocor ke tampak belakang maupun sebaliknya.
4. **Opsi Suntikan Anggaran (Budget Top-Up):**
   - Tombol **`+ Suntik Dana`** di tab **Anggaran**, tombol cepat **`+ Suntik Pas Kekurangan`** langsung di notifikasi toast saat anggaran kurang, dan di tabel **RAB Schedule**, lengkap dengan riwayat suntikan dana tersimpan.

## Ringkasan v28.0 — Dinding Kaca Lengkap dengan Rangka Aluminium (Curtain Wall)
- **Tool `Kaca` (`GW`) di Dock Bawah & Konversi 1-Klik:** Gambar langsung dinding kaca tempered bersambung lengkap dengan profil kusen, mullion, & transom aluminium di 3D maupun 2D, atau ubah dinding eksisting menjadi **Dinding Kaca Aluminium** (lurus maupun **melengkung `15°–360°`**).
- **4 Sistem Rangka Aluminium:** *Curtain Wall Kisi Penuh (Mullion & Transom + Pressure Cap)*, *Kaca Tempered Spider + Channel Aluminium*, *Dinding Kaca Pita Horizontal (Ribbon)*, & *Partisi Kaca Loft Industrial*.
- **Customisasi Lengkap di Properties Inspector:** 6 warna finishing aluminium (*Hitam Anodized, Silver Natural, Charcoal, Champagne Bronze, Putih Powder-Coat, Motif Kayu*), 5 jenis kaca (*Clear, Biru Stopsol Reflektif, Hijau Arsitektur, Dark Smoke, Frosted Buram*), jumlah kolom/baris kaca, ketebalan profil aluminium (`4–12 cm`), dan plint/ambang bawah (`0–120 cm`).
- **Terintegrasi Penuh:** Mendukung pintu/jendela tertanam (*hosted*), simbol CAD denah 2D & DED A3, kalkulasi RAB (luas kaca $m^2$ + profil aluminium $m'$), serta export **GLB, Blender `.py`, SketchUp `.dae`/`.rb`, & IFC4 (`IFCCURTAINWALL`)**.

## Ringkasan v27.0 — Auto-Lubang Plafon & Lantai Atas Real-Time, Railing Pengaman Void & Tangga Flush ke Tapak Atas
1. **Auto-Lubang Plafon & Pelat Lantai Atas Real-Time (`stairwellEngine.js`):**
   - Setiap tangga yang dipasang menuju lantai atas otomatis memotong **lubang 3D asli** pada **Plafon lantai bawah** sekaligus **Pelat Lantai / Dak lantai atas** tepat pada lokasi kedatangan tangga (mendukung multi-lantai `L1 → L2 → L3 → LN` dan mengikuti pergeseran/rotasi tangga secara real-time!).
   - Ukuran lubang otomatis pas mengikuti bentuk tangga + margin kelonggaran yang dapat disesuaikan (`0–80 cm`), serta input manual **Lebar Lubang, Panjang Lubang, & Geser Offset X/Z** di *Properties Inspector*.
2. **Railing Pengaman Keliling Lubang & List Penutup Tepi Lubang (`Void Liner`):**
   - Otomatis memasang pagar pengaman (**Kaca + Stainless**, **Besi Hollow Minimalis**, atau **Kayu Jati + Kaca**) setinggi `0.85–1.30m` di sekeliling lubang lantai atas sambil menyisakan **celah akses keluar terbuka** persis di sisi kedatangan tangga (otomatis atau pilih sisi manual).
3. **Penyempurnaan Geometri Semua 6 Tipe Tangga ke Tapak Atas:**
   - Anak tangga terakhir dan tapak sambungan atas (*top arrival landing/bridge*) pada seluruh 6 variasi tangga (*Bentuk-U, Heliks, Spiral Logam, Melengkung Modern, Spiral Desainer, & Kantilever*) kini duduk **rata sempurna (flush)** menempel ke tepi pelat lantai atas tanpa celah.
   - Terintegrasi penuh di **3D Viewport, Denah 2D (VOID TANGGA), X-Ray Anatomi Besi (Balok Pengaku Lubang), RAB Netto, & Export GLB / Blender `.py` / SketchUp `.dae`/`.rb`**.

## Ringkasan v26.0 — Perfect Corner-to-Corner Miter Wall Join (0 Gap, 0 Overlap, Exact Degree)
- **Sambung Dinding Otomatis Sudut Sempurna (`computePerfectMiterWallJoin` & `solveMultiWallCornerJoins`):**
  - Saat 2 atau lebih dinding dipilih (`Ctrl + Klik`) lalu klik **`Sambung`** (atau 2 klik lewat mode **`Sambung`**), kedua dinding otomatis bertemu **corner-to-corner** secara matematis: sisi luar bertemu persis di titik perpotongan luar (`Q_outer`, **tidak kurang / 0 gap**) dan sisi dalam terpotong persis di titik perpotongan dalam (`Q_inner`, **tidak overlap / 0 tumpang tindih**).
  - **Snap Derajat Arsitektural Otomatis:** Sudut yang sedikit miring (±3,5° dari `30°, 45°, 60°, 90°, 108°, 120°, 135°, 150°`) otomatis diluruskan ke derajat eksak, dan sudut bebas apa pun tetap terpotong miter secara presisi (termasuk dinding dengan ketebalan berbeda & sambungan **T-Junction flush**).
  - **Konsisten di 3D, 2D, Ruang 10 Bentuk & Semua Export:** Dinding bermiter tampil mulus dengan tekstur PBR tanpa distorsi di **Viewport 3D**, **2D Floor Plan**, **DED A3**, **Ruang Dinding 10 Bentuk (`WS`)**, penarikan rantai dinding (`WA`), serta **Export GLB, Blender `.py`, & SketchUp `.dae`/`.rb`**.

## Ringkasan v25.0 — Dak Otomatis per Lantai, Personalisasi Dinding Lengkung 15°–360° & Ruang Dinding 10 Bentuk
1. **Pelat Dak Beton Otomatis Saat Lantai Ditambahkan:**
   - Menambah lantai baru (`+ Lantai` di Manajer Lantai maupun `+ Lantai N` cepat) otomatis menambahkan **Pelat Dak Beton** mengikuti selubung bangunan lantai bawahnya, lengkap dengan opsi **Dak Atap Beton (Rooftop)** dan tombol cepat **`+ Dak`** di tiap level.
2. **Personalisasi Dinding Melengkung Lengkap di Properties Inspector (`15°–360°`):**
   - Toggle cepat **`Lengkungkan`**, preset sudut **`45° / 90° / 120° / 180° / 270° / 360°`**, slider **Sudut Busur (`15°–360°`)**, slider **Radius (`R`)**, slider **Kehalusan Kurva (`12–64` segmen)**, serta 6 tipe dinding lengkung (*Single Arc, Serpentine, Battered, Kolonade, Berkisi, Kantilever*).
3. **Gambar Rectangle Dinding Langsung Menjadi 1 Bagian & 10 Bentuk Geometri (`WS` — `Bentuk`):**
   - Tarik persegi (*Drop Rectangle*) di kanvas 3D atau 2D untuk langsung membentuk ruang dinding menyatu **1 Bagian (`joinedGroupId`, bebas clash)** dengan opsi **`+Lantai`** & **`+Dak`**.
   - Dapat langsung dibentuk atau diubah kapan saja di *Properties Inspector* menjadi: **Kotak (Rectangle), Lingkaran 360°, Bentuk L, Bentuk U, Bentuk T, Pentagon (Segi-5), Hexagon (Segi-6), Octagon (Segi-8), Trapesium, & Kapsul (Ujung Lengkung 180°)** lengkap dengan slider Panjang, Lebar, Tinggi, & Proporsi Sayap.

## Ringkasan v24.0 — Kontrol Matahari & Alam di Tab Anggaran + Universal Load Semua Format Export
1. **Toggle Pagi / Siang / Sore / Malam + Terrain di Bawah X-Ray Canvas (`Tab Anggaran`):**
   - Seluruh kontrol matahari (**Pagi, Siang, Sore, Malam**, Auto-Siklus, Slider 24 Jam, Toggle Alam ON/OFF, dan dropdown 6 Lokasi Terrain) kini tersusun rapi di bawah **X-Ray Canvas** pada tab **Anggaran (Limit Anggaran Tersedia)** sehingga kanvas 3D lebih bersih dan lega.
2. **Load Project Universal dari Semua Format Export (`universalProjectImporter.js`):**
   - Pada halaman awal **Mulai Project Baru** (maupun tombol **Load** di Toolbar atas), kini dapat memuat & membuka ulang **semua 10 format file yang bisa diekspor oleh 3D-PR4Y**: `.3dpr4y.json`, `.glb/.gltf`, `.py` (Blender), `.dae` (SketchUp), `.rb` (SketchUp Ruby), `.ifc` (BIM IFC4), `.dxf` (AutoCAD), `.html` (HTML5 3D & DED A3), `.svg` (DED A3), dan `.csv` (RAB).
   - Setiap file hasil export dari 3D-PR4Y menyematkan snapshot state proyek *lossless* berstandar aman di tiap formatnya (plus *fallback parser* untuk file versi lama maupun file eksternal) sehingga saat di-load kembali seluruh model 3D, material, cat/PBR, kolam, tangga, lantai & terrain pulih 100% sempurna!

## Ringkasan v23.0 — 6 Pilihan Terrain & Konteks Lokasi (Pedesaan, Perumahan, Perkotaan, Pegunungan, Pantai, Lahan Kering)
- **Pilih Terrain Saat Buat Project Baru (`NewProjectModal`) & Ganti Live di 3D (`Viewport3D`):**
  1. **Pedesaan (Tanah & Rumput Sedikit):** Tanah merah-coklat alami dengan bercak rumput liar sedikit, jalan kerikil desa, pepohonan & perbukitan.
  2. **Perumahan / Cluster Modern:** Kavling taman rapi, jalan aspal perumahan + trotoar kanstin, lampu jalan, dan deretan **rumah tetangga 1–2 lantai** (jendela menyala saat malam!).
  3. **Perkotaan / City Center:** Lahan beton/aspal kota, jalan raya 2 lajur bermarka & zebra cross, lampu kota, dan **skyline 25+ gedung bertingkat / pencakar langit** bercahaya saat malam.
  4. **Pegunungan / Villa Dataran Tinggi:** Padang rumput hijau lebat, hutan cemara & tropis, batu andesit, & puncak gunung tinggi 360°.
  5. **Pantai / Pesisir Resort:** Pasir pantai cerah, lautan biru berkilau + garis ombak putih, pohon kelapa & pulau jauh.
  6. **Lahan Kering / Kavling Siap Bangun:** Tanah kering berpasir & berbatu minimal vegetasi untuk studi massa & lahan baru.
- **Lubang Galian Kolam Renang** bekerja otomatis di ke-6 jenis terrain, dan **Render Real-Life AI Prompt** otomatis menyelaraskan konteks lokasi yang dipilih!

## Ringkasan v22.0 — Terrain Alam 3D, Matahari Pagi–Malam, Kolam Renang Galian & Editor Multi-Lantai 3D/2D
1. **Terrain Realistis 360° & Siklus Matahari (Pagi, Siang, Sore, Malam):**
   - Halaman rumput & potongan tanah nyata, pepohonan tropis & cemara, bebatuan, serta perbukitan & gunung berjarak jauh 360° yang menyatu dengan kabut atmosfer.
   - Panel kontrol matahari real-time (**Pagi 07:30**, **Siang 12:30**, **Sore 17:15**, **Malam 21:15** + Slider 24 Jam + Auto-Siklus + Toggle Alam ON/OFF) lengkap dengan bintang malam dan lampu kolam otomatis menyala saat Sore/Malam.
2. **Kolam Renang (`PL`) dengan Drop Rectangle & Galian Tanah Asli:**
   - Klik & tarik persegi di halaman 3D/2D untuk membuat kolam renang ukuran bebas — **rumput & tanah di dalam kolam otomatis terpotong/hilang 100%** sehingga air bergelombang, dinding mozaik, tangga Roman, tangga stainless, dan LED bawah air terlihat jernih.
   - 4 pilihan material kolam (*Mozaik Biru*, *Batu Hijau Sukabumi*, *Putih Turkuois*, *Andesit Gelap*), kedalaman, lebar dek, warna LED, volume liter & RAB otomatis, serta terekspor ke DED A3, GLB, Blender `.py`, & SketchUp.
3. **Manajer Lantai Multi-Story (`+ Lantai 2..N`), Edit Lengkap di 3D, Geser Lantai & 2D Anti-Tumpang Tindih:**
   - Buat Lantai 2 hingga Lantai N dengan 3 pilihan (**Salin Denah & Struktur Lantai Bawah**, **Pelat Dak Saja**, atau **Lantai Kosong**), otomatis mengangkat atap ke puncak & menyambung tangga.
   - Mode **3D Fokus Lantai (`Fokus L2`)** & **Potong Atas Lantai (`Potong`)** + kontrol **Geser Lantai (`← ↑ ↓ →` & Elevasi Y)**.
   - Di **2D View**, tersedia bar pemilih lantai khusus (`L1 | L2 | ... | + Lantai`) + toggle **Bayangan Acuan Lantai Bawah (Underlay)** non-klik agar tidak pernah tumpang tindih saat mengedit tiap lantai!

## Ringkasan v21.0 — Studio Cat Warna, Fungsi Aci Semen & 14 Tekstur PBR 3D Aktif Penuh
1. **Tekstur PBR 3D 100% Berfungsi & Identik dengan Preview (`pbrTextureStudio.js` + `textureLoader.js`):**
   - Menghasilkan tekstur PBR **512×512** secara instan (Diffuse + Bump 3D + Roughness) lengkap dengan perbaikan shader recompilation (`key`) dan normalisasi UV dinding agar tidak pernah lagi polos atau gagal muat.
   - 14 pilihan tekstur PBR 3D: *Acian Semen Halus*, *Cat Tembok Roller*, *Bata Merah Ekspos 3D*, *Bata Putih Industrial*, *Batu Alam Andesit Susun Sirih*, *Beton Ekspos Board-Formed*, *Plester Kamprot*, *Kayu Jati Solid*, *Kayu Oak Parket*, *Panel Fluted WPC*, *Marmer Putih Carrara*, *Granit 60×60 Terrazzo*, *Genteng Keramik Terakota 3D*, & *Atap Sirap Bitumen Slate*.
   - Dilengkapi **Slider Skala Tekstur (`0.4×–3.5×`)**, **Relief 3D Bump (`0%–200%`)**, dan **Tint Warna** di atas tekstur PBR.
2. **Fungsi Aci / Acian Semen (`Aci Semen`):**
   - Sekali klik untuk melapisi dinding/elemen dengan tekstur **Acian Semen Halus** warna semen asli (*Semen Muda*, *Semen Standar*, *Semen Ekspos*), serta opsi langsung memberi warna cat di atas acian.
3. **Cat Warna Real-Time (Single & Multi-Select `Ctrl+Klik`):**
   - 16 swatch warna cat arsitektur + Color Picker bebas (`HEX`) + pilihan kilap (**Matte**, **Satin**, **Glossy**), tersedia di *Properties Inspector*, *Quick-Action Bar* bawah kanvas, maupun *Sample 3D Library*.

## Ringkasan v20.0 — Hapus Peringatan Clash, Sambung 1 Bagian Utuh & Plafon Penutup Sebelum Atap
1. **Tombol Hapus pada Tab Clash = Hapus Peringatan Saja:**
   - Menekan tombol **Hapus** pada peringatan clash hanya menyembunyikan/menghapus peringatannya (`ignoredClashKeys`) tanpa menghapus atau mengubah elemen/properti bangunan. Tersedia tombol pulihkan peringatan tersembunyi kapan saja.
2. **Tombol Sambung = Menjadi 1 Bagian Utuh Tanpa Merubah Bentuk & Posisi (+ Bebas Peringatan Clash):**
   - Memilih 2+ objek (`Ctrl + Klik`) atau 2 klik di mode Sambung langsung menyatukan seluruh objek tersebut ke dalam **1 Bagian (`joinedGroupId`)** tanpa mengubah posisi, ukuran, atau bentuk aslinya sedikit pun.
   - Seluruh peringatan tumpang tindih (*clash*) antar objek dalam bagian yang sama otomatis menghilang. Klik biasa memilih & menggeser 1 bagian bersama (tahan `Alt+Klik` untuk pilih 1 elemen saja, atau klik **Pisahkan** untuk memisahkan grup).
3. **Elemen Plafon Penutup Sebelum Atap (`ceiling` — 4 Variasi 3D + Auto-Fit Ruangan):**
   - Model awal kini langsung dilengkapi **Plafon Penutup Utama** tepat di bawah atap (`+3.50m`) sebelum struktur atap dimulai.
   - 4 variasi 3D: **Gypsum Datar + Cornice**, **Drop Ceiling + Cove LED Hangat**, **Coffered Klasik**, dan **Kisi-Kisi Kayu Akustik** lengkap dengan lampu **Downlight LED**, pratinjau otomatis saat diarahkan ke ruangan, dan tombol 1-klik **+ Plafon Bawah Atap** / **Pas Ruangan**.

## Ringkasan v19.0 — 6 Dinding Lengkung, 6 Pintu/Jendela Lengkung & Customisasi 3D Lengkap
1. **7 Jenis Dinding 3D (Datar + 6 Variasi Dinding Lengkung Arsitektural):**
   - **Single Arc (Busur Tunggal)**, **Serpentine (Gelombang S)**, **Battered Curved (Miring 4°–24° + Counterweight & Drip Groove)**, **Colonnade Arches (Kolonade Busur + Kusen Aluminium & Kaca)**, **Ribbed Curved (Kisi-Kisi Kayu Fin Timber + Rangka Baja)**, dan **Cantilever Curved (Dinding Melayang Gap 30cm + Pilar Angkur)**.
   - Customisasi penuh per tipe (Radius R, Amplitudo & Gelombang, Kemiringan Battered, Jumlah Bay Busur & Kaca, Jumlah Kisi Kayu, Celah Melayang, Koping, Pondasi Lengkung, Balik Arah) + Anatomi Besi X-Ray Lengkung.
2. **7 Model Pintu 3D & 7 Model Jendela 3D (Termasuk 6 Variasi Lengkung Presisi):**
   - **Pintu Lengkung:** *Arched Double Door* (Busur Ganda), *Curved Glass Sliding Door* (Geser Kaca Lengkung), *Modern Curved Pivot Door* (Pivot Lengkung).
   - **Jendela Lengkung:** *Arched Classic Fanlight*, *Curved Panorama Bay Window* (2–6 segmen), dan *Circular Oculus Round Window* (Kisi Sunburst/Silang/Polos).
   - Customisasi penuh: **Slider Bukaan Daun (`0–100%`)**, Radius Lengkung, Tinggi Lengkung Busur, Jumlah Bay, Pola Kisi Oculus, Warna & Tebal Kusen, potongan dinding busur/bulat otomatis, serta penyesuaian kontur otomatis saat ditempel pada dinding lengkung.
3. **Customisasi RCC & Cakar Ayam pada Pondasi (`Footplate` vs `Sedyatmo` + Diameter Besi `D10–D19`)** terintegrasi di Mode X-Ray Anatomi.

## Ringkasan v18.0 — 6 Variasi Tangga Arsitektural & X-Ray Anatomi Besi Kerangka Rumah
1. **6 Variasi Desain Tangga Arsitektural Multi-Lantai (Lantai 1 → Lantai 2 s/d LN):**
   - **1. Tangga Balik (Bentuk-U)** — indung tangga struktural, kayu, balustrade kaca, tiang newel & bordes.
   - **2. Tangga Melengkung (Heliks)** — indung beton melengkung 180°, finishing soffit, anak tangga walnut & kaca lengkung kontinu.
   - **3. Tangga Spiral (Logam)** — kolom as pusat baja, plat baja radial, railing pipa baja melingkar & platform.
   - **4. Tangga Melengkung Modern (Kayu/Kaca + Strip LED)** — anak tangga kayu melayang, tulang punggung baja tersembunyi, pagar kaca lengkung & lampu LED hangat.
   - **5. Tangga Spiral Melingkar (Desainer)** — beton poles, penguat luar, pagar kaca + braket baja antikarat (S.S.) & bordes.
   - **6. Tangga Melayang Kantilever** — dinding beton bertulang, dudukan baja tersembunyi, anak tangga oak tanpa riser & balustrade kaca.
2. **Mode X-Ray Anatomi Besi & Kerangka Rumah (`StructuralAnatomyMesh`):**
   - Saat **X-Ray** aktif (dengan opsi **Anatomi Besi & Kerangka Rumah**), seluruh anatomi kerangka & besi penyangga terlihat menyala di dalam bangunan: tulangan pokok & sengkang kolom/balok, anyaman cakar ayam & stek pondasi, ring balok + sloof + kolom praktis + balok lintel dinding, wiremesh pelat lantai, rangka hollow plafon, kuda-kuda baja ringan + gording + jurai atap (semua 8 tipe atap), serta rangka baja & angkur kantilever di dalam tangga.

## Ringkasan v17.0
- **4 Bentuk Tangga Parametrik 3D & 2D:** **Tangga Bentuk U (Bordes)**, **Tangga Bentuk L (90°)**, **Tangga Lurus**, dan **Tangga Putar (Spiral)** lengkap dengan railing pengaman, bordes antar-lantai, dan kalkulasi rumus kenyamanan **SNI (`2 × Optrede + Antrede`)**.
- **Dukungan Multi-Lantai Tak Terbatas (`L1 → L2 → L3 → ... → LN`):** Atur *Dari Lantai* dan *Sampai Lantai* mana saja, gunakan tombol 1-klik **`Full L1→LN`**, atau tambah lantai baru (`+ Lantai N`) yang otomatis memperpanjang tangga hingga lantai tertinggi baru.
- **Integrasi Penuh:** Tampil di semua Denah 2D lantai yang dilewati, terhitung otomatis di RAB & Budget Limiter, serta terekspor 1:1 ke **GLB, Blender `.py`, SketchUp `.dae`/`.rb`, IFC4 (`IFCSTAIR`), DED A3 (Denah & Potongan), & HTML5 3D**.

## Fitur Utama v16.x
1. **Export 3D Multi-Platform (GLB, Blender Python `.py`, & SketchUp `.dae` / `.rb`)**:
   - **GLB (`.glb`)**: Binary glTF 2.0 langsung dari geometri BIM lengkap (dinding berlubang pintu/jendela, 8 tipe atap + 7 aksesori, pelat sudut kustom, struktur & MEP).
   - **Blender Python (`.py`)**: Script `bpy` siap pakai lengkap dengan Collections per kategori BIM, Principled BSDF materials, konversi sumbu Z-up presisi, Sun light & Camera.
   - **SketchUp (`.dae` & `.rb`)**: Format COLLADA 1.4.1 (`.dae`) langsung *File → Import* di SketchUp skala 1:1 meter + SketchUp Ruby Script (`.rb`) untuk membangun native Groups/Tags & *Save As `.skp`*.
2. **Save & Load Project Sempurna (`.3dpr4y.json` + Auto-Save Browser + `Ctrl+S`)**:
   - Menyimpan 100% state proyek (elemen, sudut poligon kustom, Cross-Gable ridge, 7 aksesori atap, material & harga kustom, tekstur PBR, level, anggaran, tampilan, X-Ray, Section Cut) dan langsung menampilkan hasil jadi 100% utuh saat di-load.
3. **Render Real-Life AI Studio (Google Gemini & ChatGPT)**:
   - Menangkap screenshot 3D viewport otomatis (`.png`), menghasilkan prompt render arsitektur fotorealistis secara otomatis membaca model Anda (6 preset suasana + English/Indonesia), dilengkapi **kolom Copy Prompt 1-klik** dan tombol langsung ke **Google Gemini** serta **ChatGPT**.

## Cara Menjalankan (Kompatibel npm v12.2.3+ & Vite 6)
```bash
cd 3D-PR4Y
npm install
npm run dev:fresh
```
