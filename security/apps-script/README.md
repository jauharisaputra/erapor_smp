# Audit Apps Script e-Rapor SMP

## Endpoint saat ini

Frontend statis memakai `GAS_URL_BAWAAN` di `index.html` dengan format `script.google.com/macros/s/…I1eGQkYw/exec`. Pengaturan browser `erapor_smp_gas_url` dapat mengganti URL ini. Sufiks berasal dari konfigurasi Git. URL aktif yang dipilih pengguna di browser produksi belum diverifikasi. ID deployment `/exec` dan Script ID proyek editor merupakan pengenal berbeda.

Sebelum perubahan frontend, membuka halaman langsung memanggil `getAll`. Kontrak klien membaca `siswa`, `nilai`, `users` dan bagian lain dari hasil sinkronisasi, serta menggunakan data akun untuk mode lokal. Frontend juga menyerahkan operasi tulis melalui `callGasPost`. Permintaan legacy tidak menyertakan token sesi aplikasi. Maka urutan login di klien tidak membuktikan bahwa backend menerima atau menolak permintaan berdasarkan identitas. Salinan HTML historis, cache, dan data bawaan juga perlu ditinjau sebelum rilis aman.

## Kandidat di proyek uji terpisah

`Code.gs`, `Lab.html`, dan `appsscript.json` menyiapkan contoh yang mengandalkan identitas Google Workspace saat setiap RPC dijalankan. `doGet` hanya mengirim halaman kosong dari data sekolah. `eraporApi` merupakan satu pintu RPC, memeriksa identitas, domain, dan akun aktif sebelum akses data. Operasi laporan dan operasi input nilai memakai izin yang berbeda. Admin dibatasi pada dataset proyek uji. Guru memakai pasangan rombel dan mapel dari penugasan server. Wali hanya dapat membaca laporan rombel sendiri dan mengikuti penugasan mengajar untuk baca atau tulis nilai. `getAll` dalam kandidat memerlukan tujuan dan cakupan eksplisit, lalu memproyeksikan kolom yang diperlukan.

Jalankan tes lokal dengan `node --test tests/apps-script-security.test.cjs`. Tes memuat file `Code.gs` asli dengan pengganti `Session`, `PropertiesService`, `LockService`, dan `HtmlService`. Uji Chromium pada `tests/monitoring-browser.py` juga memakai mock `google.script.run` untuk memeriksa alur halaman uji.

Untuk verifikasi di Google, gunakan proyek Apps Script baru dan akun Google Workspace uji. Salin tiga file kandidat dan atur akses web app hanya untuk domain uji. Konfirmasi bahwa `Session.getActiveUser().getEmail()` benar-benar mengembalikan pengguna yang membuka web app dengan konfigurasi eksekusi yang dipilih. Jika identitas kosong, kode menolak akses. Jangan menggantinya dengan identitas pemilik deployment.

Siapkan Script Properties pada proyek uji menggunakan data sintetis:

| Properti | Isi |
| --- | --- |
| `ERAPOR_TEST_ENABLED` | `true` untuk mengaktifkan kandidat. |
| `ERAPOR_TEST_DOMAIN` | Domain Workspace uji dalam huruf kecil. |
| `ERAPOR_TEST_ACCOUNTS` | Array JSON dengan `email`, `displayName`, `role`, `active`, `homerooms` (array ID rombel), dan `teaching` (array pasangan `classId` dan `subjectId`). |
| `ERAPOR_TEST_CLASSES` | Array JSON rombel dengan `id` dan `subjects` (array ID mapel). |
| `ERAPOR_TEST_STUDENTS` | Array JSON dengan `id`, `name`, dan `classId`. |
| `ERAPOR_TEST_GRADES` | Array JSON nilai dengan `studentId`, `subjectId`, dan `score` (bilangan bulat 0–100). |

Contoh lengkap struktur ada dalam fixture Node. Script Properties di sini hanya penyimpanan uji berukuran kecil. Kandidat belum terintegrasi dengan `index.html`, Google Sheets produksi, riwayat semester, pengelolaan akun, monitoring, atau kunci leger. Pastikan seluruh operasi backend legacy melewati mekanisme otorisasi server saat integrasi. Jalankan pengujian identitas dan scope di deployment uji sebelum mengusulkan perubahan pada deployment aktif.

## Bukti yang diperlukan untuk audit backend aktif

Cocokkan deployment berakhiran `I1eGQkYw` dengan proyek di **Deploy → Manage deployments**. Berikan tautan editor proyek dengan akses baca yang memadai, atau salinan sumber `Code.gs`, file terkait, dan `appsscript.json` yang sudah disanitasi. Sertakan pengaturan **Execute as**, **Who has access**, versi deployment, dan skema tab yang digunakan tanpa isi data produksi. Jika sumber terikat pada spreadsheet, tautan editor proyek dari menu **Extensions → Apps Script** cukup untuk mengidentifikasi proyek. Deployment uji dan akun uji diperlukan untuk memeriksa efektivitas izin. Jangan sertakan sandi, token, atau data siswa.
