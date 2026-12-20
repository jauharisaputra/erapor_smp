# Catatan Pengembangan e-Rapor SMP

## Data rapor per semester (port dari e-Rapor SMK PR #31)
- Masalah: tab Nilai (nis+mapel), Walas (nis), dan TP (guru+kelas+mapel) tidak punya kolom semester, jadi Semester Genap akan menimpa Ganjil.
- Cara: tanpa ubah Apps Script dan tanpa kolom baru. Baris lama (NIS polos) = Semester Ganjil 2026/2027 (`SEMESTER_DASAR`). Semester lain disimpan di tab yang sama dengan NIS bertanda, mis. `1434@2026/2027 Genap`; NIS ganda tetap memakai `#2` di depan penanda (`1408#2@2026/2027 Genap`). Penanda dikenali hanya bila akhirannya `@<tahun>/<tahun> Ganjil|Genap` (`pecahKunciSemester`), jadi username berisi `@` tidak terpengaruh.
- Simpan: satu titik di `callGasPost` (`payloadSemesterAktif`): saveNilai/saveWalas memberi penanda pada NIS, saveTpScope pada teacher_key (kecuali baris khusus `__erapor__`). Di Semester Ganjil 2026/2027 tidak ada yang berubah.
- Muat: `barisSemesterAktif` hanya mengambil baris semester yang dipilih saat login (Nilai, Walas, TP guru) dan membuang penandanya. Migrasi cadangan lokal ke Sheets hanya bila data di memori milik semester yang sama.
- Per semester: nilai + komponen, deskripsi, TP guru, pengaturan penilaian (sudah berkunci periode), draf nilai, absensi, ekskul, kenaikan kelas, catatan wali kelas, cadangan lokal browser (`erapor_smp_db_v1` untuk Ganjil 2026/2027, `erapor_smp_db_v1::<semester>` untuk lainnya). Pengaturan KKM lama (sebelum per periode) hanya dipakai di Ganjil 2026/2027.
- Bersama untuk semua semester: akun, data siswa, biodata, TTD/logo, dan pengaturan bersama di baris khusus tab TP.
- Tampilan: tombol "Ganti" di samping penanda semester (keluar lalu ke login dengan semester lain terpilih) dan pita kuning saat membuka semester selain Ganjil 2026/2027. Pindah semester mengosongkan isian semester lain sebelum memuat Sheets, jadi data semester lain tidak tampil meski Sheets gagal dimuat.
- Uji: `node tests/semester-terpisah.mjs index.html`. Cetak rapor Ganjil (`/tmp/tools/smp-render.mjs`, VII A, VIII A, IX B) sama persis dengan main.
- Belum diuji dengan Apps Script asli: bila server menolak NIS yang tidak ada di tab Siswa (atau teacher_key bertanda), simpan Genap gagal; Ganjil tetap aman. Keputusan kenaikan kelas yang terlanjur diisi saat Ganjil tetap di baris Ganjil dan tidak terbawa ke Genap.
