# Status proyek

## Status saat ini — PAUSED

Audit keamanan Google Apps Script dijeda atas permintaan pengguna. Progres implementasi telah tersimpan di branch `development/monitoring-pengisian-nilai` hingga commit `1b54d74`, termasuk 15 tes Node dan 6 skenario Chromium yang lulus dengan data simulasi. [PR #1](https://github.com/jauharisaputra/erapor_smp/pull/1) tetap terbuka dan tidak boleh di-merge selama audit dijeda.

**Kendala terakhir.** Halaman masuk Google dapat dibuka di Chromium Cloud, tetapi sesi itu belum terautentikasi dan panel Desktop Cloud tidak tersedia bagi pengguna. Pengguna mempunyai akses editor Apps Script lewat Chrome lokal. Kode sumber produksi, manifest, dan konfigurasi deployment berakhiran `I1eGQkYw` belum diperoleh atau diverifikasi.

**Saat dilanjutkan.** Setelah pengguna meminta audit dilanjutkan, gunakan satu lampiran dari editor lokal berisi salinan sumber dan `appsscript.json` yang sudah disanitasi, beserta versi deployment, **Execute as**, dan **Who has access**. Jangan ulangi login Cloud atau meminta penambahan domain. Cocokkan deployment dan tinjau salinan kode tanpa mengubah database atau deployment aktif. Rincian pekerjaan tersisa ada di [TODO.md](TODO.md).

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

### Audit lanjutan di PR #1

Titik awal audit adalah `2a3dca1`. Repositori lengkap memuat 23 commit ketika audit dimulai, dengan dua cabang remote dan tanpa tag. Commit `413578d` memperkenalkan leger, peringkat, ekspor, dan cetak leger. Pembatasan akses rombel yang sudah ada tercatat di `2a296b0`. Penelusuran commit dan salinan HTML historis belum menemukan status atau aksi penguncian leger. Sumber `Code.gs`, manifest Apps Script, dan server lain tidak terdapat dalam riwayat.

Dari 17 akun bawaan, 8 memuat deskripsi guru umum, 6 hanya menyatakan tanggung jawab wali kelas, dan 3 memuat deskripsi administrasi. Preset tersebut tidak memberikan pasangan mapel dan rombel yang bisa digunakan untuk progres mengajar. Tidak ada daftar penugasan resmi lain yang dapat dicocokkan dari repositori. Data resmi belum dibaca atau diubah.

Monitoring kini memeriksa bahwa nama mapel sah dan setiap rombel dalam satu entri cocok secara unik. Entri ambigu dilewati, sedangkan penugasan eksplisit pada entri lain tetap tampil. Guru dengan penugasan ambigu ditandai **Ampu perlu verifikasi** dan dikeluarkan dari ringkasan status guru walaupun semua nilai pada baris terpetakannya lengkap. Admin melihat jumlah akun pengajar yang belum terpetakan. Wali hanya melihat penugasan yang dapat dikaitkan ke rombelnya dan tidak melihat identitas pengajar tanpa kecocokan rombel. Label status berlaku pada penugasan tercatat, karena kelengkapan daftar resmi tidak bisa dibuktikan dari teks Ampu saja.

Frontend kini memeriksa peran dan rombel pada pembacaan leger dan peringkat, pembuatan rapor, pratinjau, unduh Excel, dan aksi cetak. Peran wali untuk laporan berasal dari entri eksplisit `Wali Kelas <rombel>`. Hak entri akademik tetap memakai alur sebelumnya. Mock mengonfirmasi wali dapat menyimpan nilai mapel di rombel lain yang dicatat sebagai penugasannya. Perubahan ini tidak membuat Ampu menjadi kontrol izin penulisan nilai di server.

**Batas verifikasi keamanan.** Frontend memanggil `getAll` sebelum login, tanpa token sesi aplikasi atau parameter cakupan peran. Frontend juga menangani cache dan fallback lokal. Pembatasan fungsi frontend mencegah keluaran aplikasi di luar cakupan, sementara isolasi data antarperan pada backend belum dapat dibuktikan dari repositori. Pengujian tidak menghubungi endpoint produksi. Audit server memerlukan sumber Apps Script serta deployment uji dengan data simulasi. PR tetap terbuka dan menunggu audit serta persetujuan pengguna.

Verifikasi lanjutan lulus untuk 8 tes Node dan 4 skenario Chromium dengan API mock. Tes memeriksa Ampu kosong atau parsial, alias dan kode rombel ambigu, seluruh kelas admin, pembatasan fungsi data dan aksi cetak langsung untuk guru dan wali, ekspor Excel mock, pembatalan cetak setelah logout, filter, reminder, dan simpan nilai simulasi.

### Audit backend Google Apps Script

Audit dimulai dari `2cd0f0e`. Frontend menetapkan URL bawaan Apps Script dengan sufiks deployment `I1eGQkYw` pada `GAS_URL_BAWAAN`. URL tersebut bisa diganti melalui konfigurasi browser. Salinan aktif proyek Apps Script dan spreadsheet tidak ditemukan di repositori atau file lampiran. Konektor Google tidak tersedia pada sesi ini. Browser Cloud menampilkan `ERR_TUNNEL_CONNECTION_FAILED` saat membuka Google Drive dan pemeriksaan ke Drive serta Sheets ditolak proxy. Endpoint produksi tidak dipanggil. Nama proyek di Drive, Script ID, pengaturan deployment, autentikasi server, serta keamanan respons produksi belum terverifikasi.

Di frontend legacy, commit `68ec4df` menghapus sinkronisasi saat halaman dibuka, menunggu login server diterima untuk URL yang sama, dan tidak memakai akun cache untuk mengabaikan penolakan eksplisit server. Penanda login ini hanya mengatur alur klien. API legacy belum terbukti memeriksa identitas per permintaan dan HTML lama masih memuat data bawaan. Penggantian URL meminta login ulang. Alur lokal ketika layanan gagal tetap perlu dikaji sebelum produksi.

Kandidat terpisah pada `security/apps-script/` memakai identitas Google Workspace per RPC dengan izin admin, guru, dan wali dari server. Respons mengizinkan hanya kolom yang diperlukan. Baca laporan wali dan penulisan berdasarkan mapel yang diajar diperiksa secara terpisah. Operasi tulis kandidat hanya menyentuh fixture Script Properties di proyek uji. Kandidat belum terhubung ke frontend statis atau deployment aktif.

Sebanyak 15 tes Node dan 6 skenario Chromium lulus. Cakupannya meliputi penolakan sebelum login, peran dan rombel, pencabutan akses, validasi batch, serta regresi frontend. Semua memakai data simulasi. Perubahan menunggu [PR #1](https://github.com/jauharisaputra/erapor_smp/pull/1), sumber backend yang disanitasi, verifikasi deployment uji, dan persetujuan pengguna.
