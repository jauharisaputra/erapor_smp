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

Catatan pengembangan per fitur. Fitur yang diporting dari e-Rapor SMK menyebut perbedaannya dengan versi SMK.

## Catatan Wali Kelas Otomatis

- Menu **Absensi, Ekskul & Kenaikan** punya tombol **Buat Catatan Otomatis** (diporting dari e-Rapor SMK). Satu klik menyusun catatan seluruh siswa kelas terpilih tanpa layanan AI luar (aturan + templat di `TEMPLAT_CATATAN`).
- Bahan: nilai akhir mapel akademik (wajib, pilihan, Bahasa Mandarin: rata-rata, mapel terkuat, mapel di bawah KKM), sakit/izin/tanpa keterangan, dan ekskul + predikat (Sangat Baik/A, Baik/B/aktif, Cukup/C, Kurang/D). **BK tidak dihitung** (sama dengan jumlah/rata-rata di Leger). Tanpa PKL.
- KKM (`kkmCatatanMapel`): pengaturan penilaian guru mapel yang terakhir menyimpan nilai kelas+mapel itu (`pemilikPenilaian` → `pengaturanGuru`), lalu KKM yang tersimpan bersama nilai siswa (`kktp`), lalu 75.
- Variasi: tiap bagian kalimat dipilih dari beberapa templat; yang paling jarang dipakai di kelas itu didahulukan (urutan acak tetap per NIS + putaran), urutan kalimat kehadiran/kegiatan diselang-seling. Penutup khusus kelas VII (awal SMP) dan IX (persiapan ke SMA/SMK). Panjang maks. 520 karakter.
- Pilihan **Isi yang masih kosong saja** (kosong, "-", atau kalimat bawaan aplikasi) atau **Timpa semua** (perlu konfirmasi). Tiap siswa punya tautan **Buat otomatis / Buat ulang otomatis**. Hasil ditandai ungu dan baru tersimpan setelah **Simpan Data Wali Kelas** (aksi `saveWalas` yang sudah ada). Hanya admin dan wali kelas kelas itu (`bolehKelasWalas`).
- Uji: `node tests/catatan-walas-otomatis.mjs index.html`.

## Impor Absensi dari Excel/CSV

- Menu **Absensi, Ekskul & Kenaikan** punya tombol **Impor Absensi (Excel/CSV)** (diporting dari e-Rapor SMK, `handleImportAbsensi`). Header dicari di 15 baris pertama: `nis` (opsional), `nama`/`nama siswa`, `sakit`/`S`, `izin`/`I`, `alpa`/`alfa`/`alpha`/`tanpa keterangan`/`A`.
- Pencocokan: NIS (juga NIS ganda bertanda `#2` bila unik), lalu nama yang sama persis dan unik. Nama yang tidak cocok, siswa kelas lain, dan siswa yang tidak ada di file disebut di konfirmasi; data siswa yang tidak ada di file tidak diubah. Angka dibaca dengan `angkaAbsensi` ("-"/kosong = 0, "2 hari" = 2).
- **Beda dengan SMK**: SMK langsung menyimpan ke Sheets setelah konfirmasi. Di SMP hasil impor hanya mengisi kolom Ketidakhadiran (muncul pemberitahuan hijau "belum tersimpan"); tersimpan setelah wali kelas menekan **Simpan Data Wali Kelas** (`saveWalas`). Hanya admin dan wali kelas kelas itu.
- Uji: `node tests/impor-absensi.mjs index.html` (perlu jsdom dan xlsx).

## Rentang Nilai Akhir Rapor & Remedial

- Diporting dari e-Rapor SMK (`bacaBatasNilai`, `masalahBatasNilai`, `batasNilaiMapel`, `terapkanNilaiPerbaikan`, `hapusNilaiPerbaikan`, `updateNilaiPerbaikan`). Nilai akhir di bawah minimal = **Perlu remedial**, di atas maksimal = **Perlu koreksi**; rapor mencetak status itu di kolom Nilai Akhir sampai guru mapel mengisi **nilai perbaikan** (bilangan bulat dalam rentang) yang lalu menjadi nilai rapor.
- **Tidak ada rentang bawaan.** Selama admin belum mengatur rentang (`batasNilai === null`), input nilai, hitung nilai, `komponen_json`, dan cetak rapor sama persis seperti sebelumnya (diuji dan dibandingkan dengan render rapor branch utama).
- Admin mengatur rentang lewat tombol **Rentang Nilai** di menu **Input Nilai** (SMP belum punya menu Kelola Mapel seperti SMK). Satu rentang untuk semua mapel akademik; **BK tidak diperiksa**. Tombol **Matikan Rentang** menonaktifkan pemeriksaan.
- **Beda dengan SMK**: SMK punya rentang adaptif/produktif bawaan dan menyimpannya hanya di browser admin. SMP menyimpannya ke tab TP sebagai baris khusus `__erapor_batas_nilai_v1__` (kunci kosong, `{minimum, maksimum, oleh, waktu}` atau `{aktif:false, ...}`) lewat `simpanBarisKhusus`, sehingga berlaku di semua laptop. Baris dari akun selain admin diabaikan. Salinan terakhir disimpan di `localStorage` `erapor_smp_batas_nilai_v1` untuk mode tanpa Sheets.
- Nilai awal dan nilai perbaikan ikut tersimpan di `komponen_json` (`nilaiAwal`, `nilaiPerbaikan`) hanya bila ada perbaikan; `nilai_akhir` = nilai rapor. Mengubah nilai komponen sehingga nilai awal berubah menghapus perbaikan lama (`aturNilaiAwalBaru`). Perbaikan masuk draf seperti nilai lain dan tersimpan dengan **Simpan Nilai & Pengaturan**.
- Catatan wali kelas otomatis memakai minimal rentang sebagai KKM cadangan bila KKM guru mapel tidak ada.
- Bila admin mematikan rentang setelah ada perbaikan, nilai di Sheets tetap nilai perbaikan sampai guru mengubah nilai komponennya.
- Uji: `node tests/rentang-nilai-remedial.mjs index.html`.

## Input Nilai Akhir Rapor Langsung

- Diporting dari e-Rapor SMK (`bacaAngkaNilaiLangsung`, `pesanNilaiLangsung`, `simpanDrafNilaiLangsung`, `updateNilaiLangsung`/`updateNilaiAngka` SMK). Menu **Input Nilai** punya pilihan **Cara Input Nilai**: *Komponen & TP* (bawaan, sama seperti sebelumnya) atau *Nilai Akhir Langsung*.
- Mode langsung: satu kolom **Nilai Akhir Rapor** (0–100, koma/titik desimal diterima) dan kolom deskripsi tersimpan. Tombol Atur KKM, Ketik/Ubah TP, Reset Kelas, panel pengaturan dan kolom komponen disembunyikan. KKM/komponen/TP tidak dipakai; ganti cara input tidak menghitung ulang nilai.
- Nilai yang diketik menjadi draf nilai biasa (`drafNilai`, `catatDrafNilai`) di atas nilai tersimpan; mengosongkan atau mengetik nilai yang sama dengan yang tersimpan membuang draf. Tersimpan lewat **Simpan Nilai & Pengaturan** (`saveNilai` yang sudah ada). Pilihan cara input tersimpan di `pengaturanGuru[...].config.inputLangsung` — kolom ini hanya ditulis bila mode langsung dipakai, sehingga pengaturan guru yang tidak memakainya tetap sama persis.
- Hormati mode lihat-saja SMP: akun lain (mis. wali kelas) melihat mode guru mapel, tetapi pilihan dan kolom nilai terkunci (`tolakJikaHanyaLihat`).
- Rentang nilai (bila admin mengaturnya) memberi pesan "Perlu remedial/Perlu koreksi · Rentang a–b" di bawah kolom; rapor mencetak status itu.
- Template Excel dan impor memakai kolom **Nilai Akhir**; sel kosong dilewati, isi bukan angka disebut di ringkasan.
- **Beda dengan SMK**: SMK menyimpan nilai langsung di kolom draf terpisah (`nilaiLangsung`) dan menahan nilai di luar rentang sebagai draf saat Simpan. SMP memakai draf nilai biasa dan tetap menyimpan nilai di luar rentang (rapor mencetak "Perlu remedial/Perlu koreksi"), sama dengan perilaku remedial SMP.
- Deskripsi capaian tidak disusun ulang di mode langsung (sama dengan SMK): rapor memakai deskripsi yang sudah tersimpan untuk siswa itu (kosong = "-").
- Uji: `node tests/nilai-akhir-langsung.mjs index.html`.

## Gabungkan Nilai 2 Guru

- Diporting dari e-Rapor SMK (`bukaGabungNilai`, `bacaFileGabungNilai`, `hitungGabungNilai`, `prosesGabungNilai`, `terapkanGabungNilai`, `unduhGabungNilai`; dialog `#modal-gabung-nilai`). Tombol **Gabungkan Nilai 2 Guru** di kotak Impor Nilai melalui Excel (menu Input Nilai), untuk mapel yang diajar dua guru di satu kelas.
- Kedua file perlu kolom NIS, Kelas, Mata Pelajaran (template aplikasi bisa dipakai). Kelas dikenali juga dalam bentuk `8A`/`VIII-A`; mapel dikenali juga lewat nama lama (`Muatan Lokal` → Bahasa Mandarin) dan label agama cetak. File dengan kelas/mapel lain ditolak. NIS dicocokkan persis atau dengan NIS tampil (tanpa `#2`) bila unik; NIS duplikat, tidak dikenal, nilai kosong/bukan angka, dan siswa yang tidak ada di salah satu file dicatat di pratinjau.
- Nilai digabung dengan bobot Guru 1 (bawaan 50%) : Guru 2, dibulatkan. Kedua file punya **Nilai Akhir** → diterapkan sebagai Nilai Akhir Langsung (cara input ikut berganti). Selain itu → komponen yang diperlukan pengaturan mapel (Sumatif TP1..n, Sumatif Akhir bila dipakai, Formatif bila berbobot) digabung; kolom yang hanya ada di satu file diambil dari file itu (dicatat).
- **Beda dengan SMK**: hasil komponen diterapkan di cara input Komponen & TP (nilai akhir, ketercapaian TP, deskripsi otomatis ikut dihitung, perbaikan lama dihapus bila nilai awal berubah), tidak dipaksa ke Nilai Akhir Langsung. Penggabungan komponen ditolak bila mapel memakai Nilai Akhir Langsung atau pengaturan belum diisi.
- Hak: akun yang boleh membuka Input Nilai dan bukan mode lihat-saja untuk kelas+mapel itu (SMP belum punya aturan pengampu per kelas seperti SMK).
- **Terapkan** hanya mengisi draf; tersimpan setelah **Simpan Nilai & Pengaturan** (`saveNilai`). **Unduh Hasil Excel** membuat rekap nilai gabungan per guru.
- Uji: `node tests/gabung-nilai-2-guru.mjs index.html`.

## Menu pemantauan & admin dari e-Rapor SMK (20 Des 2026)

### Progres Pengisian Rapor
- Menu baru **Progres Pengisian Rapor** (wali kelas: kelas binaannya; admin: semua kelas) setelah Leger. Tabel per guru, kelas, mapel: terisi/total, belum diisi, persen dan status (Belum mulai, Sebagian, Lengkap), filter kelas dan status, tombol **Sinkronkan nilai** dan **Ekspor PDF** (cetak browser, hanya tabel).
- Terisi = nilai akhir di tab Nilai Google Sheets > 0, dicatat saat sinkron (`nilaiTersimpanProgres`, `sinkronProgresTerakhir`); draf di perangkat tidak dihitung. Mapel pilihan (Koding) dan layanan BK hanya tampil bila ada nilai atau guru.
- Beda dengan SMK: guru pengampu dibaca dari kolom Ampu dengan pola kelas SMP (`bacaAmpuSmp`, mis. "Matematika (VII A, VIII)", "IPA kelas IX", singkatan di `ALIAS_MAPEL_AMPU_SMP`). Karena Ampu guru SMP sering hanya "Guru Mata Pelajaran", bila Ampu tidak menyebut mapel dipakai akun yang terakhir menyimpan nilai kelas+mapel itu (`pemilikPenilaian`), lalu pemilik TP kelas itu (`pengampuDariPenilaian`). Logika kepemilikan penilaian tidak diubah.
- Uji: `node tests/progres-rapor.mjs index.html` (jsdom@26).

### Nilai Belum Diisi & Pengingat WhatsApp
- Menu baru **Nilai Belum Diisi & Pengingat** (wali kelas: kelasnya; admin: semua) setelah Progres. Tabel kelas, mapel, guru pengampu, jumlah dan nama siswa yang nilai akhirnya kosong/0 di Sheets; kartu pesan per guru dengan tombol **Salin** dan **Buka WhatsApp** (`https://wa.me/?text=...` tanpa nomor, guru dipilih sendiri). Tidak ada yang dikirim otomatis dan tidak ada nomor yang disimpan.
- Guru pengampu sama dengan Progres. Bila belum ditemukan atau lebih dari satu, guru dapat dipilih di tabel; pilihan wali kelas tersimpan di browser (`erapor_smp_pengampu_pengingat_v1`).
- Pesan menyebut "e-Rapor SMP", semester aktif, waktu sinkron, dan nama pengirim. Mapel pilihan (Koding) diberi catatan "abaikan siswa yang tidak mengambil"; layanan BK hanya muncul bila sudah dipakai.
- Uji: `node tests/nilai-belum-diisi.mjs index.html`.

### Atur Guru Pengampu (admin)
- Menu admin baru **Atur Guru Pengampu** setelah Akun Guru: per kelas dan mapel pilih guru pengampu (dan guru kedua), filter kelas / perlu dicek / sudah ditetapkan / guru, tombol **Kembali ikuti data Ampu** dan **Muat ulang dari Sheets**. Status: Ditetapkan admin, Dari data Ampu, Dari guru yang menyimpan nilai/TP (khusus SMP), Ampu ganda, Belum ada guru.
- Simpan: satu baris khusus tab TP `__erapor_pengampu_v1__` lewat `simpanBarisKhusus` (aksi `saveTpScope` yang sudah ada; SMP tidak punya `addTP`). Isi `{ aturan: {kunci: {kelas, mapel, guru[username], oleh, waktu}}, oleh, waktu }`; simpan ulang mengganti seluruh isi. Hanya baris yang `oleh`-nya akun admin yang dipakai; baris rusak diabaikan. Gagal simpan: pilihan tidak berlaku dan baris menampilkan "Belum tersimpan: ...".
- Dipakai di tempat yang sama dengan SMK: **Pengajar Aktif** di Input Nilai (nama guru yang ditetapkan; tanpa penetapan tetap guru yang menyimpan nilai), **Progres Pengisian Rapor**, dan **Nilai Belum Diisi & Pengingat** (penetapan admin mengalahkan pilihan lokal wali kelas; pilihan admin di tabel pengingat tersimpan ke database).
- Tidak diporting: izin pengampu di Input Nilai/Gabung Nilai SMK (`akunMengampuMapel`), karena SMP tidak membatasi input per Ampu dan kepemilikan penilaian SMP (`pemilikPenilaian`, `hanyaLihatPenilaian`) sudah mengatur siapa yang mengubah nilai. Penetapan pengampu tidak mengubah mode lihat-saja.
- Catatan: dua admin yang menyimpan bersamaan dapat saling menimpa (data terakhir dimuat saat sinkron); tekan Muat ulang dari Sheets bila ragu.
- Uji: `node tests/atur-pengampu.mjs index.html`. Uji lama `tests/deskripsi-rapor.mjs` disesuaikan (Pengajar Aktif boleh didahului guru yang ditetapkan admin).

### Kelola Mata Pelajaran (admin)
- Menu admin baru **Kelola Mata Pelajaran** setelah Atur Guru Pengampu: per kelas tambah mapel, ubah nama/kelompok, hapus dan pulihkan (nilai dan TP yang sudah tersimpan tidak dihapus). Kelompok SMP: Wajib, Pilihan, Muatan Lokal, Layanan (BK); minimal satu mapel aktif per kelas; nama ganda (termasuk nama lama) ditolak.
- Beda dengan SMK: di SMK pengaturan hanya tersimpan di browser admin (`erapor_smk_katalog_mapel_v1`), sehingga laptop guru lain tidak melihatnya. Di SMP disimpan ke database sebagai baris khusus tab TP `__erapor_kelola_mapel_v1__`, satu baris per kelas (`{ items, oleh, waktu }`, lewat `saveTpScope`), hanya dipakai bila `oleh` akun admin. Salinan terakhir disimpan di browser (`erapor_smp_kelola_mapel_v1`) agar daftar mapel benar sebelum sinkron selesai. Tanpa koneksi Sheets tombol simpan dinonaktifkan.
- Mapel tambahan memakai kunci `mapel:<kelas>:<nama>` (seperti SMK) sebagai nama mapel di tab Nilai/TP; nama tampil lewat `namaTampilMapel`, nama lama/alias lewat `namaMapelDikenal` (Ampu, impor nilai). Dipakai di Input Nilai, Leger, Progres, Nilai Belum Diisi, Atur Pengampu, Impor Data Master, dan cetak rapor (`labelMapelCetak`; nama yang diubah admin mengalahkan nama Agama otomatis). Judul kelompok rapor "Pilihan & Bahasa Mandarin" / "Layanan Bimbingan dan Konseling" mengikuti nama mapelnya; tanpa pengaturan teks dan cetak rapor sama persis (dibandingkan dengan smp-render).
- Tidak diporting: form **Rentang Nilai** (batas adaptif/produktif) yang ada di halaman yang sama di SMK, karena itu fitur terpisah khusus SMK; juga penyaring mapel yang tidak diajarkan (khusus TKJ).
- Uji: `node tests/kelola-mapel.mjs index.html`.

### Akun Guru: simpan diperiksa ke Google Sheets
- Port dari SMK PR #26. Simpan Edit Akun mengirim `updateUser` (cadangan `addUser` hanya bila username tidak diganti), lalu memuat ulang dari Sheets dan membandingkan baris akun (nama, role, ampu; password hanya dibandingkan bila server mengirimnya, nilainya tidak pernah ditampilkan). Hasil: "Tersimpan ke Google Sheets" + nama di database, atau "BELUM tersimpan" dengan alasan (nama di Sheets, baris ganda, akun tidak ditemukan, pesan server); modal tetap terbuka dengan kotak status merah. Hapus akun juga diperiksa ulang ("BELUM terhapus" bila baris masih ada).
- Sinkron Sheets tidak lagi menimpa akun dengan salinan di browser (`getEditedUsersLocal`/`getDeletedUsernamesLocal`); salinan lama `erapor_smp_edited_users_v1` / `erapor_smp_deleted_users_v1` (yang juga berisi password) dihapus setelah sinkron berhasil (`hapusOverrideAkunLokal`). Mode lokal tanpa URL Apps Script tetap menyimpan di browser seperti sebelumnya (`applyLocalUserOverridesToDb` saat aplikasi dibuka).
- Tambahan SMP: pemeriksaan menunggu sinkron otomatis yang sedang berjalan selesai (`muatUlangAkunDariSheets`) agar tidak keliru melapor "tidak bisa dimuat ulang".
- Tidak diporting: catatan gelar "Menu lain menampilkan ..." (SMK `namaTampilGuru`), karena SMP tidak punya nama tampilan terpisah; daftar Akun Guru SMP sudah memakai nama dari Sheets.
- Ganti Password (menu pengguna) tidak diubah, sama seperti SMK.
- Uji: `node tests/akun-guru-sheets.mjs index.html` (node:vm, tanpa paket).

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

## Riwayat & Unduh Database per Semester (port dari e-Rapor SMK PR #32)
- Menu baru **Riwayat & Unduh Database** (wali kelas dan admin), setelah Cetak Rapor. Tabel per semester: jumlah nilai tersimpan, data wali kelas, status arsip daftar kelas, tombol **Unduh Excel**; tombol **Unduh Semua Semester** membuat satu file dengan kolom Semester.
- Data diambil segar lewat `getAll` (semua semester ada di tab Nilai/Walas/TP dengan penanda semester). Unduhan tidak menulis apa pun ke Sheets.
- Isi file: Info, Siswa, Leger (nilai akhir per mapel tersimpan), Nilai (lengkap dengan TP, deskripsi, komponen), Absensi Ekskul Kenaikan (kolom kenaikan kelas menggantikan PKL di SMK), TP dan KKM (TP guru per kelas+mapel semester itu; KKM dari pengaturan guru yang tersimpan di nilai). Admin juga mendapat Semua TP (tanpa baris khusus `__erapor_*`) dan Akun Guru **tanpa password**.
- Cakupan: wali kelas hanya siswa yang sekarang ada di kelas binaannya (`kelasWalasDiizinkan`); admin seluruh database.
- **Arsip daftar kelas**: admin menekan **Simpan Arsip <semester aktif>**; NIS, NISN, nama, kelas siswa disimpan sebagai baris khusus tab TP lewat `simpanBarisKhusus('__erapor_arsip_semester_v1__', '<semester>', data)` (bukan addTP; helper memecah per 40.000 karakter). Menyimpan lagi mengganti arsip semester itu. Hanya arsip dari akun admin yang dipakai. Unduhan semester lama memakai kelas dari arsip; tanpa arsip memakai kelas di data siswa sekarang (tertulis di lembar Info).
- Pilihan semester di layar login bertambah otomatis tiap tahun ajaran (mulai Juli), dari 2026/2027. Ganjil 2026/2027 tetap pilihan bawaan.
- Uji: `node tests/riwayat-database.mjs index.html` (perlu jsdom dan xlsx).

## Perbaikan: arsip semester tidak terbaca (huruf besar dari Apps Script)
- Uji pertama di database asli (21 Des 2026): Apps Script menyimpan kolom kelas tab TP dalam huruf besar, jadi arsip `__erapor_arsip_semester_v1__` tersimpan dengan kelas `2026/2027 GANJIL` dan tidak cocok dengan `2026/2027 Ganjil`.
- Kunci baris khusus kini dibandingkan dalam huruf besar (`kunciBarisKhusus`), nama semester dibakukan (`kanonSemester`) saat membaca arsip dan penanda semester pada NIS/teacher_key (teacher_key bisa tersimpan huruf kecil, mis. `budi@2026/2027 genap`).
- Server tiruan di `tests/riwayat-database.mjs` dan `tests/semester-terpisah.mjs` kini meniru Apps Script asli (kelas huruf besar, teacher_key huruf kecil); keduanya gagal pada kode lama dan lulus setelah perbaikan.
