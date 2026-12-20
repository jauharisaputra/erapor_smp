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

### Identitas siswa di kaki setiap halaman (port SMK 17901e4 + PR #19)
- Sebelumnya SMP hanya punya judul "Lanjutan Rapor · nama · kelas" di halaman bagian B; halaman lanjutan tabel nilai (mis. BK yang tergeser ke halaman 2) tanpa identitas.
- `isiPratinjauRapor(siswaList, label)` membungkus tiap rapor dengan `.rapor-paket.rapor-paket-N` dan mengisi `<style id="aturan-halaman-rapor" media="print">` dengan halaman bernama per siswa: `@bottom-center` = "Nama | Kelas … | Semester … | TP …" (Times New Roman 9pt). Sampul dan identitas peserta didik kelas VII (`.rapor-tanpa-footer`) tanpa kaki halaman. Dipakai pratinjau satu siswa, Cetak Siswa Ini, dan Cetak Semua.
- Kaki halaman berada di margin bawah 1,5 cm, jadi jumlah halaman tetap 20/9/6. HTML `#print-area` hanya berbeda pembungkus `.rapor-paket` dan kelas `rapor-tanpa-footer` (dibuktikan dengan membuka pembungkus lalu membandingkan: sama). Contoh: `/tmp/out/a1-png/footer-identitas-*.png`.
- Uji: `node tests/footer-identitas.mjs index.html`.

### Logo sekolah sebagai latar (port SMK PR #2, #3, #23)
- Logo Yayasan Filadelfia (gambar sama dengan watermark e-Rapor SMK; logo sampul SMP juga sama dengan SMK) dipasang samar (opasitas 0,08, lebar 95%) di belakang **setiap halaman cetak** lewat `#watermark-rapor` (position: fixed saat cetak, diulang browser per halaman) — termasuk sampul, identitas, dan halaman lanjutan. Latar putih pembungkus dibuat transparan saat cetak agar logo terlihat.
- Pratinjau di layar: `pasangLogoLatarPratinjau()` memberi satu logo per halaman cetak (perkiraan tinggi A4 dari lebar isi lembar, halaman baru di awal lembar dan di `.rapor-penutup`; tabel BK di awal lembar lanjutan dianggap menyambung halaman nilai) dan memanjangkan lembar layar. Hanya layar (`no-print`), dihitung ulang saat ukuran jendela berubah / gambar selesai dimuat.
- Saklar **Logo latar** di toolbar Cetak Rapor (seperti SMK, bawaan **nyala**), per kelas, berlaku seketika. Disimpan ke tab TP sebagai baris khusus `__erapor_atur_cetak_v1__` (kunci = kelas, isi `{kelas, logo, oleh, waktu}`) lewat `simpanBarisKhusus`, cache browser `erapor_smp_atur_cetak_v1`. Hanya admin atau wali kelas itu yang dapat mengubah; baris dari akun lain diabaikan saat dimuat. Mode lokal: tersimpan di browser saja. Modul ini nanti diperluas oleh Atur Halaman Cetak.
- Perubahan cetak bawaan yang disengaja: logo latar tampil di semua halaman (SMK juga bawaan nyala). Teks dan jumlah halaman tidak berubah (20/9/6, teks PDF identik). Dengan logo dimatikan, HTML `#print-area` identik dengan sebelum fitur ini. Contoh: `/tmp/out/a1-png/logo-latar-cetak-*.png`, `/tmp/out/a1-png/logo-latar-pratinjau-*.png`.
- Beda dengan SMK: SMK menyimpan pengaturan cetak lewat `addTP`; SMP lewat `saveTpScope` (satu lingkup per kelas, menimpa).
- Uji: `node tests/logo-latar.mjs index.html` (19 cek).

### Cetak Massal: pilih siswa dan halaman (port SMK PR #9)
- Tombol **Cetak Massal (Pilih Siswa & Halaman)** di Cetak Rapor membuka panel: centang siswa (Pilih Semua / Kosongkan) dan halaman yang dicetak, lalu **Pratinjau Terpilih** atau **Cetak Terpilih**. Pilihan tersimpan selama sesi; ganti kelas = semua siswa kelas itu tercentang lagi.
- Halaman disesuaikan dengan rapor SMP: **Sampul** dan **Identitas Peserta Didik** (hanya kelas VII), **A. Nilai Akademik** (identitas singkat, tabel nilai, dan Layanan BK), **B sampai Tanda Tangan** (ekskul, ketidakhadiran, catatan wali kelas, tanggapan orang tua, kenaikan di semester Genap, tanda tangan). SMK memakai "A. Nilai Akademik dan B. PKL" / "C sampai Tanda Tangan" dan pilihan Laporan Halaman N dari Atur Halaman Cetak (dibawa di PR berikutnya).
- `buildSingleRaporHtml(s, cover, halaman)`: tanpa `halaman` keluaran sama persis seperti sebelumnya (dibuktikan render: HTML identik). Lembar lanjutan yang kosong (tanpa BK dan tanpa bagian B) dibuang.
- CSS cetak: `.rapor-paket + .rapor-paket` selalu mulai di halaman baru. Sebelumnya pergantian siswa hanya terjadi karena nama halaman berganti; saat hanya sampul/identitas yang dicetak (nama halaman sama), sampul siswa berikutnya tertarik ke halaman identitas siswa sebelumnya. Cetak bawaan tidak berubah (teks PDF identik, 20/9/6 halaman).
- Contoh render: VII A 2 siswa sampul+identitas = 4 halaman, VIII A bagian akhir saja = 3 halaman, IX B 2 siswa nilai saja = 2 halaman (`/tmp/out/a1-png/cetak-massal-*.png`).
- Uji: `node tests/cetak-massal.mjs index.html` (23 cek).

### Impor Foto Massal dari ZIP (port SMK handleImportFotoMassal)
- SMP memakai pas foto 3x4 di halaman identitas kelas VII, jadi fitur ini dibawa. Tombol **Impor Foto Massal** (hanya kelas VII, di samping "Sampul, Biodata & Foto Siswa"): pilih banyak foto sekaligus atau satu file ZIP. Nama file = nama siswa (huruf besar/kecil, garis bawah, akhiran " (1)" diabaikan) atau NIS. Foto diperkecil ke 240x320 sebagai JPEG (mutu 0,85, latar putih) dan disimpan di browser seperti unggah satu per satu; ringkasan menyebut foto terpasang, file tidak cocok, gagal, dan siswa yang belum punya foto.
- Beda dengan SMK: SMK memuat pustaka JSZip dari CDN (butuh internet); SMP membaca ZIP sendiri (`bacaGambarZip`, metode simpan/deflate lewat `DecompressionStream`), dengan JSZip sebagai cadangan bila kelak dimuat. ZIP64 dan entri terenkripsi tidak didukung (pesan meminta ekstrak dulu). Tambahan kecil: cocok juga lewat NIS. `compressImageDataUrl` mendapat parameter `mime` (bawaan tetap PNG untuk unggahan lain).
- Cetakan tidak berubah (HTML identik).
- Uji: `node tests/foto-massal.mjs index.html` (jsdom, 13 cek; pengecilan kanvas ditiru) dan bagian impor ZIP di `tests/cetak-chromium.mjs` (PNG asli 600x800 di ZIP → JPEG 240x320 lewat kanvas Chromium).

### Uji Chromium menu Cetak Rapor
- `CHROMIUM=/tmp/chromium PLAYWRIGHT=/tmp/tools/node_modules/playwright-core/index.mjs node tests/cetak-chromium.mjs index.html`: login lewat formulir (Apps Script tiruan) sebagai admin, wali kelas, dan guru mapel; membuka Tanda Tangan Digital, Biodata, Cetak Massal (Pratinjau Terpilih), saklar Logo latar (tersimpan lalu dipakai akun lain), Muat Ulang Nilai, dan Impor Foto Massal dari ZIP. Tidak boleh ada pageerror (19 cek).

## Atur Halaman Cetak (fitur/atur-halaman-cetak)

Port SMK PR #22, #28, #29, #30 dan perubahan sesudahnya, disesuaikan dengan bagian rapor SMP. Cabang dibuat dari ujung `fitur/cetak-rapor-seperti-smk`.

### Masalah nyata
Deskripsi capaian yang panjang membuat rapor tercetak 4 halaman (2 halaman nilai, lalu Layanan BK sendirian di halaman 3, lalu B sampai tanda tangan di halaman 4). Data uji `scen-b` (deskripsi panjang) meniru pola ini: `N N B L`.

### Fitur
- Tombol **Atur Halaman Cetak** di toolbar Cetak Rapor (wali kelas/admin) membuka panel per kelas. Tombol menampilkan "(Diubah)" bila kelas memakai susunan selain bawaan.
- Bagian yang bisa dipindah halaman (1 sampai 4): A. Nilai Akademik, Layanan BK, B. Ekstrakurikuler, C. Ketidakhadiran, D. Catatan Wali Kelas, E. Tanggapan Orang Tua, Tanda Tangan (kenaikan kelas semester Genap ikut di blok tanda tangan).
- Pilihan cepat: **Bawaan** (A+BK halaman 1, sisanya halaman 2), **BK bersama bagian akhir** (A saja di halaman 1; BK, B sampai tanda tangan di halaman 2), **Satu halaman**, atau atur sendiri per bagian.
- Ukuran huruf: otomatis (mengecil bertahap 12 → 10px dan merapatkan tabel bila bagian di satu halaman tidak muat; membesar sampai 13,5px bila halaman longgar) atau angka tetap.
- **Lembar baru mulai nomor**: memutus tabel A sebelum mata pelajaran tertentu (kepala tabel diulang di lembar baru).
- **Logo latar** pindah dari kotak centang toolbar ke panel ini dan ikut tombol **Simpan** (sebelumnya langsung tersimpan).
- Peringatan di atas pratinjau bila suatu halaman masih tidak muat walau huruf sudah paling kecil (bagian tidak dipotong, sisanya menyusul ke lembar berikut).
- Cetak Massal: bila kelas memakai susunan selain bawaan, pilihan halaman menjadi "Halaman 1" sampai "Halaman N" sesuai susunan.
- Penyimpanan: satu baris khusus per kelas `__erapor_atur_cetak_v1__` lewat `simpanBarisKhusus` (aksi `saveTpScope`), cache `erapor_smp_atur_cetak_v1`. Data lama (hanya logo) dibaca sebagai susunan bawaan.

### Beda dengan SMK
- SMK menyimpan lewat `addTP`; SMP memakai `saveTpScope` (tanpa ubah Apps Script).
- Bagian disesuaikan SMP: ada Layanan BK; tidak ada PKL, Total Nilai/Rata-rata, atau Konsentrasi Keahlian; kenaikan kelas ada di blok tanda tangan.
- Halaman 2 dst. diawali kop lanjutan SMP (nama, kelas, semester) seperti lembar lanjutan bawaan.
- Susunan bawaan tidak memakai pengecilan huruf otomatis, supaya cetakan tanpa setelan sama persis dengan sebelumnya.
- Templat rapor dipecah menjadi potongan (`htmlKopNilai`, `htmlTabelA`, `htmlBk`, `htmlKopLanjutan`, `htmlEkskul`, `htmlAbsen`, `htmlCatatan`, `htmlTanggapan`, `htmlKenaikan`, `htmlTtd`); templat bawaan merangkainya kembali dalam urutan yang sama (keluaran byte-identik).

### Hasil
- Tanpa setelan: HTML `#print-area` identik dengan ujung cabang Part A (logo mati dan nyala), halaman 20/9/6. Skenario deskripsi panjang tanpa setelan juga identik.
- Deskripsi panjang (`scen-b`), "BK bersama bagian akhir": VIII 12 → 9 halaman, VII 12 → 10 halaman (rapor 4 halaman menjadi 3, BK tidak lagi sendirian). "Satu halaman" juga 3 halaman.
- Deskripsi sedang (`scen-c`), "BK bersama bagian akhir": 3 → 2 halaman (12 baris nilai muat di halaman 1 dengan huruf 12px rapat).
- Contoh PNG: `/tmp/out/b-png/atur-halaman-bk-akhir-viii-sebelum4-sesudah3.png`, `/tmp/out/b-png/atur-putus-lembar-ips-r1.png`.

### Uji
- `node tests/atur-halaman-cetak.mjs index.html` (jsdom, 36 cek: bawaan identik, preset, putus lembar, simpan baris khusus, data lama, Cetak Massal per halaman).
- `node tests/logo-latar.mjs index.html` diperbarui ke panel + Simpan (21 cek).
- `tests/cetak-chromium.mjs`: saklar logo lewat panel; dengan `TW_CSS=<tailwind hasil kompilasi>` juga menghitung halaman PDF (deskripsi panjang 6 → 5 halaman untuk dua siswa dengan "BK bersama bagian akhir"); tanpa `TW_CSS` bagian itu dilewati.
- `tests/deskripsi-rapor.mjs` (uji lama SMP): cek urutan sumber di bagian 14 disesuaikan dengan potongan templat.
