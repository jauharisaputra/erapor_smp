# Progres e-Rapor SMP

## Cetak rapor seperti e-Rapor SMK (fitur/cetak-rapor-seperti-smk)

### TTD kepala sekolah bersama (port SMK PR #13)
- Admin mengunggah/menggores TTD kepala sekolah di **Cetak Rapor → Tanda Tangan Digital**; TTD disimpan ke tab TP sebagai baris khusus `__erapor_ttd_kepsek_v1__` (kunci kosong) lewat `simpanBarisKhusus` (aksi `saveTpScope` yang sudah ada, tanpa ubah Apps Script; gambar panjang dipecah per 40.000 karakter).
- Setiap selesai muat dari Sheets (`PEMUAT_BARIS_KHUSUS`), semua akun memakai TTD itu, menggantikan TTD kepsek lama di browser. Hanya data dengan `oleh` akun admin yang dipakai. Hapus TTD oleh admin menyimpan isi kosong (rapor semua kelas tanpa TTD kepsek).
- Bila server gagal, TTD menunggu di browser admin (`erapor_smp_ttd_kepsek_tertunda_v1`) dan dikirim ulang otomatis (30 detik / sinkron berikutnya / saat tab ditinggalkan).
- Beda dengan SMK: SMK memakai `addTP` (baris baru tiap simpan) dan memperkecil gambar sampai 45.000 karakter; SMP mengganti satu lingkup dan memecah gambar. Selama admin belum pernah menyimpan, TTD kepala sekolah tetap per browser seperti sebelumnya (walas tetap bisa mengunggah di browsernya); setelah ada TTD bersama, unggah TTD kepsek hanya untuk admin. Stempel tetap per browser (sama seperti SMK).
- Uji: `node tests/ttd-kepsek-bersama.mjs index.html` (19 cek).

### TTD & stempel proporsional (port SMK PR #17)
- `gambarTtdRapor` / `gambarStempelRapor`: TTD wali kelas, TTD kepala sekolah, dan stempel tingginya mengikuti kotak `.ruang-ttd` (64px, sama dengan ruang Orang Tua/Wali) dengan `object-fit: contain` / lebar otomatis, jadi tidak gepeng/melar dan tetap di kotak yang sama. Di halaman identitas kelas VII, ruang TTD mengisi sisa tinggi kolom di samping pas foto; stempel tetap menimpa sudut pas foto.
- Perubahan cetak bawaan yang disengaja: TTD yang lebar kini memakai tinggi penuh ruang (dulu dibatasi 155px lebar). Jumlah halaman data uji tetap 20/9/6; contoh sebelum/sesudah: `/tmp/out/a1-png/ttd-proporsional-*.png`.
- Uji: `node tests/ttd-proporsional.mjs index.html` (35 cek).

### Cetak memakai nilai tersimpan + Muat Ulang Nilai (port SMK PR #7)
- Sebelumnya: SMP sudah membuang draf milik guru lain, tetapi draf yang belum disimpan milik akun pencetak (`pakaiDrafNilai`) ikut tercetak di rapor dan leger. Sekarang `nilaiRaporSiswa(s, mapel)` mengambil nilai tersimpan (nilai sebelum draf, `nilaiSebelumDraf`) bila terhubung Google Sheets; dipakai di `buildSingleRaporHtml`, `hitungRingkasNilai` (peringkat) dan `dataLeger`. Mode lokal tanpa Sheets tetap memakai nilai di browser.
- `deskripsiRapor` hanya memakai deskripsi draf apa adanya untuk data draf di layar input; nilai tersimpan disusun dari TP seperti biasa.
- Cetak Rapor: tombol **Muat Ulang Nilai** (memuat ulang dari Sheets lalu menggambar ulang pratinjau) dan keterangan sumber nilai + waktu muat. Tidak tampil di mode lokal. Cetakan data uji identik.
- Uji: `node tests/cetak-nilai-tersimpan.mjs index.html` (9 cek).

### Catatan setelan cetak Chrome (port SMK PR #24)
- Kotak catatan (no-print, di luar `#print-area`) di bawah tombol Cetak: kertas A4, halaman per lembar 1, margin Default, Skala Default (100) lewat Setelan lainnya; periksa Skala bila hasil cetak kecil (kasus SMK: Chrome mengingat skala 30%). Teks sama dengan SMK. Cetakan tidak berubah.
- Uji: `node tests/catatan-setelan-cetak.mjs index.html`.
