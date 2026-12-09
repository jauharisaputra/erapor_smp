# Status proyek

## 9 Desember 2026

Branch `development/monitoring-pengisian-nilai` dibuat dari main `2a296b0`. Logika agregasi dan reminder ditambahkan terlebih dahulu di `466986d`, lalu dihubungkan ke menu **Monitoring Pengisian Nilai** untuk admin dan wali kelas di `c4161d1`. Perubahan menunggu peninjauan di [PR #1](https://github.com/jauharisaputra/erapor_smp/pull/1).

- Admin melihat seluruh rombel. Wali kelas melihat rombel dari cakupan yang sama dengan leger. Guru biasa tidak dapat membuka monitoring. Hak entri nilai akademik tetap memakai alur yang sudah ada.
- Progres dihitung per guru, mapel, dan rombel dari nilai akhir positif pada data yang sedang dimuat. Nol digunakan aplikasi sebagai nilai kosong. Ringkasan menghitung setiap akun guru satu kali untuk seluruh penugasannya di cakupan pengguna. Filter status berlaku pada baris penugasan.
- Nilai yang tersedia adalah satu nilai akhir per siswa dan mapel di suatu rombel. Jika guru berbagi penugasan, mereka melihat progres dari nilai yang sama. Data yang tersedia dari API saat ini tidak memisahkan nilai berdasarkan pengirim atau pilihan semester di browser.
- Kolom `Ampu` menjadi sumber penugasan. Gunakan nama mata pelajaran sesuai aplikasi, lalu tulis kelas secara lengkap, misalnya `Matematika: VII A, VII B; Bahasa Indonesia: VIII A`. Penugasan dapat digabung dengan peran wali, misalnya `Wali Kelas VII A | Matematika: VIII A`. Gunakan `Matematika: semua kelas` bila memang berlaku untuk setiap rombel.
- Akun dengan deskripsi umum seperti `Guru Mata Pelajaran` atau hanya `Wali Kelas VII A` belum memberikan penugasan mapel yang dapat dipetakan. Rombel yang sama sekali belum memiliki penugasan terpetakan diberi pemberitahuan.
- Reminder merangkum kekurangan semua penugasan guru di cakupan pengguna. WhatsApp membuka draf pesan dan pengguna memilih penerimanya karena data akun saat ini tidak memiliki nomor WhatsApp. Pesan tidak memuat nama siswa, NIS, nilai individual, atau sandi.

### Verifikasi

Lima tes Node lulus. Empat skenario Chromium lulus dengan data simulasi, termasuk admin pada 1440×900, wali kelas pada 390×844, guru pada 1280×800, dan wali tanpa rombel yang cocok pada 390×844. Pemeriksaan mencakup filter, ringkasan, progress bar, clipboard dan salin manual, URL WhatsApp, cakupan rombel, pemeriksaan hak cetak, peringkat, dan penyimpanan nilai ke API mock.

Leger, peringkat, cetak rapor, penyimpanan nilai, serta Apps Script belum diubah. Sumber dan riwayat yang tersedia tidak memuat mekanisme penguncian leger terpisah untuk diverifikasi. Pembatasan baru mengikuti otorisasi di UI aplikasi statis. Aturan akses server berada di luar repositori ini dan belum diverifikasi.
