# Pekerjaan tersisa

**PAUSED — Audit keamanan Google Apps Script.** Tunggu instruksi pengguna sebelum melanjutkan audit. Pertahankan PR #1 terbuka. Jangan merge ke `main`, mengubah database atau deployment produksi, mencoba login Cloud lagi, atau meminta penambahan domain.

Kendala terakhir adalah panel Desktop Cloud yang tidak tersedia bagi pengguna, sehingga sesi Cloud belum terautentikasi. Jalur lanjutan yang disepakati adalah salinan tersanitasi dari editor Apps Script di Chrome lokal. Lampiran dapat berupa satu file teks dengan nama setiap file sumber, `appsscript.json`, dan detail deployment berakhiran `I1eGQkYw`. Jangan sertakan kredensial atau data pribadi.

## Setelah pengguna meminta audit dilanjutkan

- Cocokkan deployment bawaan berakhiran `I1eGQkYw` dengan proyek editor. Dapatkan akses baca atau salinan sumber Apps Script yang disanitasi, manifest, versi deployment, dan pengaturan eksekusi/akses. Lihat `security/apps-script/README.md`.
- Verifikasi respons backend aktif dan pengaturan identitas melalui sumber dan deployment uji yang terpisah. Uji semua handler legacy, termasuk pembacaan sebelum login, akses data lintas peran, dan penulisan berdasarkan rombel serta mapel.
- Setelah kontrak backend diketahui, integrasikan frontend dengan otorisasi server dan tangani data akun/siswa bawaan, cache, dan versi historis secara terpisah. Jangan memakai perubahan urutan login sebagai bukti keamanan server.
- Cocokkan Ampu dengan penugasan resmi dan temukan sumber mekanisme penguncian leger bila dikelola di luar riwayat Git ini.
- Pertahankan [PR #1](https://github.com/jauharisaputra/erapor_smp/pull/1) tanpa merge dan jangan mengubah deployment produksi sambil menunggu audit serta persetujuan pengguna.
