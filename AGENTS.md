# Pengembangan e-Rapor SMP

- Baca PROJECT_STATUS.md, CHANGELOG.md, dan TODO.md sebelum mengedit. Periksa status Git, commit terakhir, dan fitur yang sudah ada.
- Kerjakan hanya di repositori erapor_smp. Titik masuk aktif adalah `index.html`. File HTML bernomor dan file bernama e-rapor-smp-filadelfia adalah salinan historis.
- Pertahankan format aplikasi statis yang bisa dijalankan dari satu file HTML. Baca bagian skrip yang relevan karena HTML memuat aset dan data bawaan yang besar.
- Pakai data simulasi, blokir akses ke Apps Script produksi saat pengujian, dan ganti operasi WhatsApp dengan mock. Sinkronisasi awal aplikasi bisa melakukan migrasi lokal ke Google Sheets.
- Jaga batas peran dan kelas. Jangan mengubah data nilai, akun, kata sandi, atau data pribadi untuk pengujian. Hindari mencetak data bawaan dan kredensial ke log.
- Jalankan `node --test tests/monitoring-model.test.cjs` untuk perubahan monitoring. Periksa tampilan dan akses melalui alur login yang memakai API mock.
- Simpan progres teruji bertahap di branch pengembangan, perbarui dokumen progres, lalu buka PR ke main untuk peninjauan.
