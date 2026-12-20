# Progres e-Rapor SMP

## Menu pemantauan & admin dari e-Rapor SMK (20 Des 2026)

### Progres Pengisian Rapor
- Menu baru **Progres Pengisian Rapor** (wali kelas: kelas binaannya; admin: semua kelas) setelah Leger. Tabel per guru, kelas, mapel: terisi/total, belum diisi, persen dan status (Belum mulai, Sebagian, Lengkap), filter kelas dan status, tombol **Sinkronkan nilai** dan **Ekspor PDF** (cetak browser, hanya tabel).
- Terisi = nilai akhir di tab Nilai Google Sheets > 0, dicatat saat sinkron (`nilaiTersimpanProgres`, `sinkronProgresTerakhir`); draf di perangkat tidak dihitung. Mapel pilihan (Koding) dan layanan BK hanya tampil bila ada nilai atau guru.
- Beda dengan SMK: guru pengampu dibaca dari kolom Ampu dengan pola kelas SMP (`bacaAmpuSmp`, mis. "Matematika (VII A, VIII)", "IPA kelas IX", singkatan di `ALIAS_MAPEL_AMPU_SMP`). Karena Ampu guru SMP sering hanya "Guru Mata Pelajaran", bila Ampu tidak menyebut mapel dipakai akun yang terakhir menyimpan nilai kelas+mapel itu (`pemilikPenilaian`), lalu pemilik TP kelas itu (`pengampuDariPenilaian`). Logika kepemilikan penilaian tidak diubah.
- Uji: `node tests/progres-rapor.mjs index.html` (jsdom@26).
