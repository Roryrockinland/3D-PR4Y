# Katalog model publik

Katalog membaca file langsung dari repository publik `roryrockinland/3D-PR4Y`, branch `main`, di `public/models/doors`, `windows`, `furniture`, dan `sanitair`. Folder ini dan dokumentasi lokal tidak mengunggah aset apa pun ke GitHub. Tambahkan aset ke repository melalui alur publikasi biasa agar terlihat oleh aplikasi. Folder yang belum ada atau kosong ditampilkan sebagai katalog kosong.

Letakkan GLB 2.0 mandiri (maksimum 50 MiB) dan gambar pratinjau di folder kategori yang sama, contohnya:

```text
public/models/doors/pintu-kayu.glb
public/models/doors/pintu-kayu.2d.png
public/models/doors/pintu-kayu.3d.png
```

Nama dasar dan huruf besar/kecil gambar harus sama dengan GLB. Ekstensi gambar yang didukung: `png`, `jpg`, `jpeg`, `webp`. Gambar 2D dan 3D bersifat opsional dan merupakan gambar statis, bukan renderer 3D interaktif. Jangan gunakan GLB yang merujuk sumber eksternal. Pastikan hak distribusi dan lisensi aset memungkinkan publikasi.

Daftar diambil dari GitHub Contents API; pratinjau dari raw.githubusercontent.com. GLB baru diunduh ketika pengguna menekan **Unduh & pasang**, dibatasi 50 MiB dan disimpan di IndexedDB. Pilih elemen pintu/jendela/family yang sesuai dahulu. Koneksi dan IndexedDB dibutuhkan; pembatasan API GitHub, CORS, atau folder tidak tersedia akan ditampilkan sebagai pesan. Katalog ini tidak menggunakan token, proxy, atau repository kustom.

File proyek menyimpan referensi aset, bukan isi GLB di dalam JSON. Jika proyek dipindah ke perangkat lain, model memerlukan akses ke URL publik atau pengunduhan ulang. Ekspor 3D dan aplikasi lain belum tentu membawa model custom ini; periksa hasil ekspor sebelum digunakan.
