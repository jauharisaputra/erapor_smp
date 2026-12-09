# Pengembangan e-Rapor SMP

- Baca PROJECT_STATUS.md, CHANGELOG.md, dan TODO.md sebelum mengedit. Periksa status Git, commit terakhir, dan fitur yang sudah ada.
- Kerjakan hanya di repositori erapor_smp. Titik masuk aktif adalah `index.html`. File HTML bernomor dan file bernama e-rapor-smp-filadelfia adalah salinan historis.
- Pertahankan format aplikasi statis yang bisa dijalankan dari satu file HTML. Baca bagian skrip yang relevan karena HTML memuat aset dan data bawaan yang besar.
- Pakai data simulasi, blokir akses ke Apps Script produksi saat pengujian, dan ganti operasi WhatsApp dengan mock. Sinkronisasi awal aplikasi bisa melakukan migrasi lokal ke Google Sheets.
- Jaga batas peran dan kelas. Jangan mengubah data nilai, akun, kata sandi, atau data pribadi untuk pengujian. Hindari mencetak data bawaan dan kredensial ke log.
- Jalankan `node --test tests/monitoring-model.test.cjs` untuk perubahan monitoring. Periksa tampilan dan akses melalui alur login yang memakai API mock.
- Simpan progres teruji bertahap di branch pengembangan, perbarui dokumen progres, lalu buka PR ke main untuk peninjauan.
- Uji browser dengan Playwright Python dan Chromium. Simpan skrip dari `https://cdn.tailwindcss.com` ke file lokal, lalu jalankan `python3 tests/monitoring-browser.py --tailwind /path/to/tailwind.js`. Uji tersebut memakai salinan HTML yang datanya diganti dengan fixture sebelum sinkronisasi, mencegat semua request browser, dan memerlukan sandbox Chromium yang berfungsi.
- Perlakukan Ampu sebagai teks penugasan yang perlu diverifikasi. Hitung hanya pasangan mapel dan rombel yang eksplisit. Tandai bagian yang ambigu dan keluarkan akun terkait dari ringkasan status guru. Jangan menebak penugasan berdasarkan nilai, jabatan, atau daftar rombel.
- Periksa izin pada fungsi pengambilan data, pembuatan rapor, ekspor, dan cetak, selain navigasi. Lakukan regresi dengan API mock. Keamanan produksi memerlukan verifikasi terpisah pada server dan deployment uji. Jangan merge tanpa kajian keamanan dan persetujuan pengguna.
- Untuk audit Apps Script, jangan menyalin URL deployment lengkap, kredensial, atau data asli ke log maupun commit baru. Cocokkan deployment dengan proyek editor melalui akses yang sah. Jalankan `node --test tests/*.test.cjs` dan tes Chromium dengan mock sebelum mengusulkan perubahan.
- File di `security/apps-script/` adalah kandidat uji terpisah. Ikuti README di direktori tersebut dan verifikasi identitas serta cakupan pada deployment uji. Jangan menerbitkan atau mengubah deployment aktif tanpa persetujuan.
