# Progres e-Rapor SMP

Catatan pengembangan per fitur. Fitur yang diporting dari e-Rapor SMK menyebut perbedaannya dengan versi SMK.

## Catatan Wali Kelas Otomatis

- Menu **Absensi, Ekskul & Kenaikan** punya tombol **Buat Catatan Otomatis** (diporting dari e-Rapor SMK). Satu klik menyusun catatan seluruh siswa kelas terpilih tanpa layanan AI luar (aturan + templat di `TEMPLAT_CATATAN`).
- Bahan: nilai akhir mapel akademik (wajib, pilihan, Bahasa Mandarin: rata-rata, mapel terkuat, mapel di bawah KKM), sakit/izin/tanpa keterangan, dan ekskul + predikat (Sangat Baik/A, Baik/B/aktif, Cukup/C, Kurang/D). **BK tidak dihitung** (sama dengan jumlah/rata-rata di Leger). Tanpa PKL.
- KKM (`kkmCatatanMapel`): pengaturan penilaian guru mapel yang terakhir menyimpan nilai kelas+mapel itu (`pemilikPenilaian` → `pengaturanGuru`), lalu KKM yang tersimpan bersama nilai siswa (`kktp`), lalu 75.
- Variasi: tiap bagian kalimat dipilih dari beberapa templat; yang paling jarang dipakai di kelas itu didahulukan (urutan acak tetap per NIS + putaran), urutan kalimat kehadiran/kegiatan diselang-seling. Penutup khusus kelas VII (awal SMP) dan IX (persiapan ke SMA/SMK). Panjang maks. 520 karakter.
- Pilihan **Isi yang masih kosong saja** (kosong, "-", atau kalimat bawaan aplikasi) atau **Timpa semua** (perlu konfirmasi). Tiap siswa punya tautan **Buat otomatis / Buat ulang otomatis**. Hasil ditandai ungu dan baru tersimpan setelah **Simpan Data Wali Kelas** (aksi `saveWalas` yang sudah ada). Hanya admin dan wali kelas kelas itu (`bolehKelasWalas`).
- Uji: `node tests/catatan-walas-otomatis.mjs index.html`.

## Impor Absensi dari Excel/CSV

- Menu **Absensi, Ekskul & Kenaikan** punya tombol **Impor Absensi (Excel/CSV)** (diporting dari e-Rapor SMK, `handleImportAbsensi`). Header dicari di 15 baris pertama: `nis` (opsional), `nama`/`nama siswa`, `sakit`/`S`, `izin`/`I`, `alpa`/`alfa`/`alpha`/`tanpa keterangan`/`A`.
- Pencocokan: NIS (juga NIS ganda bertanda `#2` bila unik), lalu nama yang sama persis dan unik. Nama yang tidak cocok, siswa kelas lain, dan siswa yang tidak ada di file disebut di konfirmasi; data siswa yang tidak ada di file tidak diubah. Angka dibaca dengan `angkaAbsensi` ("-"/kosong = 0, "2 hari" = 2).
- **Beda dengan SMK**: SMK langsung menyimpan ke Sheets setelah konfirmasi. Di SMP hasil impor hanya mengisi kolom Ketidakhadiran (muncul pemberitahuan hijau "belum tersimpan"); tersimpan setelah wali kelas menekan **Simpan Data Wali Kelas** (`saveWalas`). Hanya admin dan wali kelas kelas itu.
- Uji: `node tests/impor-absensi.mjs index.html` (perlu jsdom dan xlsx).
