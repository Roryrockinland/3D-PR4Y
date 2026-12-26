# Kontrol AI lokal dan denah — prototipe

> **Status:** AI Bridge tidak dirender pada aplikasi web. Repository ini belum memiliki shell aplikasi desktop native; panduan bridge di bawah adalah arsip teknis prototipe, bukan fitur desktop yang sudah tersedia. AI Architect dalam aplikasi tetap tersedia. Menyembunyikan antarmuka tidak menghentikan proses MCP yang sudah berjalan; hentikan proses tersebut melalui klien MCP jika sebelumnya diaktifkan.

Tahap pertama menyediakan **AI Architect di aplikasi** dan **bridge MCP lokal** untuk klien seperti Claude. Bridge tidak menjalankan perintah otomatis: agen dapat membaca snapshot yang secara eksplisit dibagikan pengguna dan mengusulkan model pengganti. Pengguna harus meninjau dan menyetujui proposal di aplikasi. Ini bukan kontrol langsung terhadap setiap tool, dan belum mendukung render atau video otomatis.

> **Cadangkan proyek dengan Save sebelum menerapkan hasil AI.** Penerapan mengganti level dan elemen serta mereset history Undo; model baru juga dapat tersinkron ke kolaborator yang sedang terhubung. Hasil AI adalah perkiraan, bukan gambar konstruksi atau perhitungan struktur yang telah diverifikasi.

## 1. AI Architect dalam aplikasi

1. Jalankan aplikasi dengan `npm run dev` dan buat atau buka proyek.
2. Buka **Menu Pro → AI Architect & Multi-Denah → 3D**, atau gunakan tombol AI Architect di panel Trace-to-3D.
3. Pilih provider dan isi konfigurasi yang dibutuhkan. Untuk denah, unggah gambar dan beri tag lantai; masukkan lebar acuan dan instruksi. Data denah dan prompt dikirim ke provider/proxy yang dipilih.
4. Klik **Analisis dengan AI**, tinjau ringkasan hasil, lalu konfirmasi jika ingin mengganti model. Mengubah input membatalkan hasil preview sebelumnya.

Maksimal enam gambar, 5 MiB per gambar dan 15 MiB total. Lebar acuan hanya instruksi untuk model AI, bukan kalibrasi yang terverifikasi. **Uji Demo Offline** membuat contoh parametrik dan tidak membaca gambar. Trace-to-3D sendiri adalah underlay untuk jiplak manual, bukan deteksi otomatis.

API key provider langsung masih disimpan di `localStorage` oleh aplikasi; jangan gunakan kredensial sensitif pada perangkat bersama. Mode proxy memerlukan server milik pengguna sendiri dan tidak otomatis aman. Belum ada backend proxy provider bawaan.

## 2. Hubungkan klien MCP

### Persiapan

Butuh Node.js >= 18.18 dan klien MCP yang mendukung transport stdio. Generate token rahasia acak menggunakan terminal privat:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Jangan menempelkan token di chat, URL, source code, atau repository. Simpan konfigurasi klien dan token secara privat. Bridge hanya bind ke `127.0.0.1`; jangan diekspos ke jaringan publik.

### Konfigurasi klien

Tambahkan contoh berikut ke konfigurasi MCP klien Anda, ganti path dengan path absolut aktual, origin dengan URL aplikasi yang persis sama, dan token dengan token privat Anda. Cara membuka konfigurasi dan me-restart klien bergantung pada aplikasi klien.

```json
{
  "mcpServers": {
    "3d-pr4y": {
      "command": "node",
      "args": ["E:/project/3D-PR4Y-v37.5.0/server/ai-control-mcp.js"],
      "env": {
        "PR4Y_AI_ORIGIN": "http://localhost:5173",
        "PR4Y_AI_PORT": "43127",
        "PR4Y_AI_TOKEN": "ISI_TOKEN_ACAK_PRIVAT_ANDA"
      }
    }
  }
}
```

`http://localhost:5173` dan `http://127.0.0.1:5173` adalah origin yang berbeda. Jika Vite memilih port lain, sesuaikan `PR4Y_AI_ORIGIN` dan restart proses MCP. Port bridge juga harus sama dengan yang dimasukkan di aplikasi. Setiap instance MCP membuka port bridge sendiri; jangan jalankan dua instance pada port yang sama. Tanpa token konfigurasi, server membuat token acak dan mencetaknya pada stderr; beberapa klien mungkin menyembunyikan atau menyimpan log tersebut.

### Alur penggunaan

1. Buka 3D-PR4Y pada **origin tepat** sesuai konfigurasi, lalu buat/buka proyek.
2. Klik **AI Bridge**, isi port bridge dan token, lalu klik **Bagikan Snapshot** dan setujui konfirmasi. Ini membagikan data proyek kepada klien MCP; lakukan hanya jika Anda mengizinkan.
3. Minta agen menggunakan tool `status` / `read_project` untuk memahami snapshot, kemudian `propose_project` dengan `snapshotId` dari `read_project` untuk mengusulkan perubahan sebagai proyek lengkap. Snapshot tidak diperbarui otomatis: setelah menyelesaikan proposal, gunakan **Bagikan Snapshot** lagi jika proyek berubah.
4. Klik **Periksa Proposal**. Aplikasi menampilkan penjelasan dan ringkasan jumlah/jenis elemen; ini bukan preview geometri. Proposal yang tidak lolos validasi hanya bisa ditolak.
5. Simpan cadangan; klik **Setujui dan Terapkan** hanya setelah meninjau, atau **Tolak / Hapus**. Jika proyek berubah sejak proposal ditinjau, periksa ulang proposal sebelum menerapkan.
6. Klik **Putuskan** untuk menghapus token dari memori antarmuka. Hentikan proses MCP untuk menghapus snapshot/proposal dari memori server; putuskan UI saja tidak menghapus data pada server.

### Cakupan dan batasan

- `status`, `read_project`, dan `propose_project` adalah tool MCP awal. Proposal harus berupa payload `3D-PR4Y-PROJECT` lengkap dengan `data.levels` dan `data.elements`, sesuai snapshot yang dibaca. Maksimal satu proposal tertunda; payload dibatasi sekitar 1 MiB.
- Hanya level dan elemen hasil validasi diterapkan; material, family, aset, nama, dan pengaturan dari proposal diabaikan. Validator mempertahankan hanya field dasar dan sebagian parameter atap; properti khusus lain dibuang. Tipe elemen yang belum didukung akan ditolak, sehingga beberapa proyek yang ada belum bisa diproses tanpa kehilangan detail. Jangan gunakan untuk merevisi proyek detail tanpa memeriksa hasil dan menyimpan cadangan.
- Perubahan bersifat penggantian model, bukan edit inkremental atau tool-calling per elemen. Tidak ada preview visual, konfirmasi hasil kembali ke agen, atau jaminan interoperabilitas dengan semua klien MCP.
- Token dan pemeriksaan origin mengurangi akses tak sengaja; itu bukan perlindungan terhadap proses lokal jahat, ekstensi browser, atau XSS pada origin yang diizinkan. Jalankan hanya di perangkat dan origin tepercaya. Jangan bagikan denah sensitif kepada layanan AI tanpa izin.
- Render real-time Cinema, ekspor gambar, pembuatan video, kontrol kamera dan hasil render AI belum terintegrasi ke bridge. Video yang ada sebelumnya merupakan perekaman canvas manual, bukan video otomatis dari agen.
