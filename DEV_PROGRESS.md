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

## Rentang Nilai Akhir Rapor & Remedial

- Diporting dari e-Rapor SMK (`bacaBatasNilai`, `masalahBatasNilai`, `batasNilaiMapel`, `terapkanNilaiPerbaikan`, `hapusNilaiPerbaikan`, `updateNilaiPerbaikan`). Nilai akhir di bawah minimal = **Perlu remedial**, di atas maksimal = **Perlu koreksi**; rapor mencetak status itu di kolom Nilai Akhir sampai guru mapel mengisi **nilai perbaikan** (bilangan bulat dalam rentang) yang lalu menjadi nilai rapor.
- **Tidak ada rentang bawaan.** Selama admin belum mengatur rentang (`batasNilai === null`), input nilai, hitung nilai, `komponen_json`, dan cetak rapor sama persis seperti sebelumnya (diuji dan dibandingkan dengan render rapor branch utama).
- Admin mengatur rentang lewat tombol **Rentang Nilai** di menu **Input Nilai** (SMP belum punya menu Kelola Mapel seperti SMK). Satu rentang untuk semua mapel akademik; **BK tidak diperiksa**. Tombol **Matikan Rentang** menonaktifkan pemeriksaan.
- **Beda dengan SMK**: SMK punya rentang adaptif/produktif bawaan dan menyimpannya hanya di browser admin. SMP menyimpannya ke tab TP sebagai baris khusus `__erapor_batas_nilai_v1__` (kunci kosong, `{minimum, maksimum, oleh, waktu}` atau `{aktif:false, ...}`) lewat `simpanBarisKhusus`, sehingga berlaku di semua laptop. Baris dari akun selain admin diabaikan. Salinan terakhir disimpan di `localStorage` `erapor_smp_batas_nilai_v1` untuk mode tanpa Sheets.
- Nilai awal dan nilai perbaikan ikut tersimpan di `komponen_json` (`nilaiAwal`, `nilaiPerbaikan`) hanya bila ada perbaikan; `nilai_akhir` = nilai rapor. Mengubah nilai komponen sehingga nilai awal berubah menghapus perbaikan lama (`aturNilaiAwalBaru`). Perbaikan masuk draf seperti nilai lain dan tersimpan dengan **Simpan Nilai & Pengaturan**.
- Catatan wali kelas otomatis memakai minimal rentang sebagai KKM cadangan bila KKM guru mapel tidak ada.
- Bila admin mematikan rentang setelah ada perbaikan, nilai di Sheets tetap nilai perbaikan sampai guru mengubah nilai komponennya.
- Uji: `node tests/rentang-nilai-remedial.mjs index.html`.
