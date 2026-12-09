# Riwayat perubahan

## Belum dirilis

### 9 Desember 2026

- Tambah menu Monitoring Pengisian Nilai untuk admin dan wali kelas dengan ringkasan guru, pencarian, serta filter kelas, mapel, dan status.
- Tampilkan jumlah siswa, nilai akhir terisi dan belum terisi, persentase, serta indikator progres berwarna per penugasan.
- Tambah draf reminder WhatsApp dan aksi salin dengan ringkasan kekurangan sesuai cakupan kelas.
- Tambah tes model dengan data simulasi dan tes browser dengan API mock untuk monitoring serta regresi entri nilai, leger, peringkat, dan cetak rapor.
- Tambah instruksi pengembangan dan dokumentasi progres.

### Audit lanjutan

- Pisahkan penugasan Ampu yang ambigu dari ringkasan progres guru dan tampilkan penanda verifikasi pada baris yang dapat dipetakan.
- Validasi kecocokan rombel wali secara eksplisit, dan periksa peran serta rombel pada fungsi leger, peringkat, penyusunan rapor, unduh, dan cetak.
- Tambah regresi data simulasi untuk Ampu parsial, pemanggilan fungsi laporan, cakupan seluruh kelas admin, serta cetak yang tertunda saat logout.

### Audit Google Apps Script

- Tunda sinkronisasi frontend legacy sampai login server diterima untuk endpoint yang sama.
- Tambah kandidat Apps Script terpisah yang memeriksa identitas Google Workspace, peran, rombel, dan penugasan mapel pada setiap RPC. Sertakan halaman uji dan regresi dengan mock.
- Dokumentasikan kontrak legacy, batas verifikasi backend, dan informasi proyek yang diperlukan untuk audit deployment aktif.
