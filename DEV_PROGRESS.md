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
