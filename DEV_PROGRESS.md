# Progres e-Rapor SMP

## Menu pemantauan & admin dari e-Rapor SMK (20 Des 2026)

### Progres Pengisian Rapor
- Menu baru **Progres Pengisian Rapor** (wali kelas: kelas binaannya; admin: semua kelas) setelah Leger. Tabel per guru, kelas, mapel: terisi/total, belum diisi, persen dan status (Belum mulai, Sebagian, Lengkap), filter kelas dan status, tombol **Sinkronkan nilai** dan **Ekspor PDF** (cetak browser, hanya tabel).
- Terisi = nilai akhir di tab Nilai Google Sheets > 0, dicatat saat sinkron (`nilaiTersimpanProgres`, `sinkronProgresTerakhir`); draf di perangkat tidak dihitung. Mapel pilihan (Koding) dan layanan BK hanya tampil bila ada nilai atau guru.
- Beda dengan SMK: guru pengampu dibaca dari kolom Ampu dengan pola kelas SMP (`bacaAmpuSmp`, mis. "Matematika (VII A, VIII)", "IPA kelas IX", singkatan di `ALIAS_MAPEL_AMPU_SMP`). Karena Ampu guru SMP sering hanya "Guru Mata Pelajaran", bila Ampu tidak menyebut mapel dipakai akun yang terakhir menyimpan nilai kelas+mapel itu (`pemilikPenilaian`), lalu pemilik TP kelas itu (`pengampuDariPenilaian`). Logika kepemilikan penilaian tidak diubah.
- Uji: `node tests/progres-rapor.mjs index.html` (jsdom@26).

### Nilai Belum Diisi & Pengingat WhatsApp
- Menu baru **Nilai Belum Diisi & Pengingat** (wali kelas: kelasnya; admin: semua) setelah Progres. Tabel kelas, mapel, guru pengampu, jumlah dan nama siswa yang nilai akhirnya kosong/0 di Sheets; kartu pesan per guru dengan tombol **Salin** dan **Buka WhatsApp** (`https://wa.me/?text=...` tanpa nomor, guru dipilih sendiri). Tidak ada yang dikirim otomatis dan tidak ada nomor yang disimpan.
- Guru pengampu sama dengan Progres. Bila belum ditemukan atau lebih dari satu, guru dapat dipilih di tabel; pilihan wali kelas tersimpan di browser (`erapor_smp_pengampu_pengingat_v1`).
- Pesan menyebut "e-Rapor SMP", semester aktif, waktu sinkron, dan nama pengirim. Mapel pilihan (Koding) diberi catatan "abaikan siswa yang tidak mengambil"; layanan BK hanya muncul bila sudah dipakai.
- Uji: `node tests/nilai-belum-diisi.mjs index.html`.

### Atur Guru Pengampu (admin)
- Menu admin baru **Atur Guru Pengampu** setelah Akun Guru: per kelas dan mapel pilih guru pengampu (dan guru kedua), filter kelas / perlu dicek / sudah ditetapkan / guru, tombol **Kembali ikuti data Ampu** dan **Muat ulang dari Sheets**. Status: Ditetapkan admin, Dari data Ampu, Dari guru yang menyimpan nilai/TP (khusus SMP), Ampu ganda, Belum ada guru.
- Simpan: satu baris khusus tab TP `__erapor_pengampu_v1__` lewat `simpanBarisKhusus` (aksi `saveTpScope` yang sudah ada; SMP tidak punya `addTP`). Isi `{ aturan: {kunci: {kelas, mapel, guru[username], oleh, waktu}}, oleh, waktu }`; simpan ulang mengganti seluruh isi. Hanya baris yang `oleh`-nya akun admin yang dipakai; baris rusak diabaikan. Gagal simpan: pilihan tidak berlaku dan baris menampilkan "Belum tersimpan: ...".
- Dipakai di tempat yang sama dengan SMK: **Pengajar Aktif** di Input Nilai (nama guru yang ditetapkan; tanpa penetapan tetap guru yang menyimpan nilai), **Progres Pengisian Rapor**, dan **Nilai Belum Diisi & Pengingat** (penetapan admin mengalahkan pilihan lokal wali kelas; pilihan admin di tabel pengingat tersimpan ke database).
- Tidak diporting: izin pengampu di Input Nilai/Gabung Nilai SMK (`akunMengampuMapel`), karena SMP tidak membatasi input per Ampu dan kepemilikan penilaian SMP (`pemilikPenilaian`, `hanyaLihatPenilaian`) sudah mengatur siapa yang mengubah nilai. Penetapan pengampu tidak mengubah mode lihat-saja.
- Catatan: dua admin yang menyimpan bersamaan dapat saling menimpa (data terakhir dimuat saat sinkron); tekan Muat ulang dari Sheets bila ragu.
- Uji: `node tests/atur-pengampu.mjs index.html`. Uji lama `tests/deskripsi-rapor.mjs` disesuaikan (Pengajar Aktif boleh didahului guru yang ditetapkan admin).

### Kelola Mata Pelajaran (admin)
- Menu admin baru **Kelola Mata Pelajaran** setelah Atur Guru Pengampu: per kelas tambah mapel, ubah nama/kelompok, hapus dan pulihkan (nilai dan TP yang sudah tersimpan tidak dihapus). Kelompok SMP: Wajib, Pilihan, Muatan Lokal, Layanan (BK); minimal satu mapel aktif per kelas; nama ganda (termasuk nama lama) ditolak.
- Beda dengan SMK: di SMK pengaturan hanya tersimpan di browser admin (`erapor_smk_katalog_mapel_v1`), sehingga laptop guru lain tidak melihatnya. Di SMP disimpan ke database sebagai baris khusus tab TP `__erapor_kelola_mapel_v1__`, satu baris per kelas (`{ items, oleh, waktu }`, lewat `saveTpScope`), hanya dipakai bila `oleh` akun admin. Salinan terakhir disimpan di browser (`erapor_smp_kelola_mapel_v1`) agar daftar mapel benar sebelum sinkron selesai. Tanpa koneksi Sheets tombol simpan dinonaktifkan.
- Mapel tambahan memakai kunci `mapel:<kelas>:<nama>` (seperti SMK) sebagai nama mapel di tab Nilai/TP; nama tampil lewat `namaTampilMapel`, nama lama/alias lewat `namaMapelDikenal` (Ampu, impor nilai). Dipakai di Input Nilai, Leger, Progres, Nilai Belum Diisi, Atur Pengampu, Impor Data Master, dan cetak rapor (`labelMapelCetak`; nama yang diubah admin mengalahkan nama Agama otomatis). Judul kelompok rapor "Pilihan & Bahasa Mandarin" / "Layanan Bimbingan dan Konseling" mengikuti nama mapelnya; tanpa pengaturan teks dan cetak rapor sama persis (dibandingkan dengan smp-render).
- Tidak diporting: form **Rentang Nilai** (batas adaptif/produktif) yang ada di halaman yang sama di SMK, karena itu fitur terpisah khusus SMK; juga penyaring mapel yang tidak diajarkan (khusus TKJ).
- Uji: `node tests/kelola-mapel.mjs index.html`.

### Akun Guru: simpan diperiksa ke Google Sheets
- Port dari SMK PR #26. Simpan Edit Akun mengirim `updateUser` (cadangan `addUser` hanya bila username tidak diganti), lalu memuat ulang dari Sheets dan membandingkan baris akun (nama, role, ampu; password hanya dibandingkan bila server mengirimnya, nilainya tidak pernah ditampilkan). Hasil: "Tersimpan ke Google Sheets" + nama di database, atau "BELUM tersimpan" dengan alasan (nama di Sheets, baris ganda, akun tidak ditemukan, pesan server); modal tetap terbuka dengan kotak status merah. Hapus akun juga diperiksa ulang ("BELUM terhapus" bila baris masih ada).
- Sinkron Sheets tidak lagi menimpa akun dengan salinan di browser (`getEditedUsersLocal`/`getDeletedUsernamesLocal`); salinan lama `erapor_smp_edited_users_v1` / `erapor_smp_deleted_users_v1` (yang juga berisi password) dihapus setelah sinkron berhasil (`hapusOverrideAkunLokal`). Mode lokal tanpa URL Apps Script tetap menyimpan di browser seperti sebelumnya (`applyLocalUserOverridesToDb` saat aplikasi dibuka).
- Tambahan SMP: pemeriksaan menunggu sinkron otomatis yang sedang berjalan selesai (`muatUlangAkunDariSheets`) agar tidak keliru melapor "tidak bisa dimuat ulang".
- Tidak diporting: catatan gelar "Menu lain menampilkan ..." (SMK `namaTampilGuru`), karena SMP tidak punya nama tampilan terpisah; daftar Akun Guru SMP sudah memakai nama dari Sheets.
- Ganti Password (menu pengguna) tidak diubah, sama seperti SMK.
- Uji: `node tests/akun-guru-sheets.mjs index.html` (node:vm, tanpa paket).
