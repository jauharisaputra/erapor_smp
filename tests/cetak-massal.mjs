// Uji Cetak Massal (port e-Rapor SMK PR #9): pilih siswa dan halaman (sampul, identitas, A. Nilai Akademik,
// B sampai Tanda Tangan) yang dicetak. Tanpa pilihan halaman, rapor tetap lengkap seperti biasa.
// Jalankan: node tests/cetak-massal.mjs [index.html]   (butuh jsdom@26)
import { bacaHtml, perangkat, pencatat, sleep } from './_bantu-cetak.mjs';

const html = bacaHtml(process.argv[2] || new URL('../index.html', import.meta.url));
const galat = [];
const { cek, selesai } = pencatat();
const p = await perangkat(html, null, { nama: 'LOK', galat });
p.ev(`
  db.users = [{ username: 'noni', nama: 'Noni', role: 'walas', ampu: 'Wali Kelas VII A' }, { username: 'budi', nama: 'Budi', role: 'walas', ampu: 'Wali Kelas VIII A' }];
  const buat = (nis, kelas, bk) => { const st = getStrukturKurikulumSmp(kelas); const s = { nis, nisn: '0' + nis, nama: 'SISWA ' + nis, kelas, nilaiMapel: {}, biodata: {}, ekskul: [], absensi: { sakit: 0, izin: 0, alpa: 0 }, catatanWalas: 'Baik' };
    st.wajib.slice(0, 3).forEach(m => { s.nilaiMapel[m] = { nilai: 80, deskripsi: 'baik' }; }); if (bk) s.nilaiMapel[st.layanan[0]] = { nilai: 85, deskripsi: 'mengenali diri' }; return s; };
  db.siswa = [buat('1301', 'VII A', true), buat('1302', 'VII A', false), buat('1303', 'VII A', true), buat('1381', 'VIII A', true)];
  currentUser = { nama: 'Noni', role: 'walas', ampu: 'Wali Kelas VII A', semester: '2026/2027 Ganjil', loginUsername: 'noni' };
  document.getElementById('login-screen').classList.add('hidden'); document.getElementById('app-screen').classList.remove('hidden');
  selectedKelas = 'VII A';
`);
const lembar = (nis, halaman) => {
  const d = p.doc.createElement('div');
  d.innerHTML = p.ev(`buildSingleRaporHtml(db.siswa.find(s => s.nis === '${nis}'), true, ${JSON.stringify(halaman)})`);
  return [...d.querySelectorAll('.rapor-sheet')].map(el => el.classList.contains('rapor-cover') ? 'sampul'
    : el.classList.contains('rapor-hal-nilai') ? 'nilai'
    : el.classList.contains('rapor-lanjutan') ? 'lanjutan' + (el.querySelector('.rapor-bk') ? '+bk' : '') + (el.querySelector('.rapor-penutup') ? '+akhir' : '')
    : 'biodata').join(',');
};

// 1. Tanpa pilihan halaman: keluaran sama persis dengan sebelumnya.
cek(p.ev(`buildSingleRaporHtml(db.siswa[0], true) === buildSingleRaporHtml(db.siswa[0], true, null)`), 'Tanpa pilihan halaman: rapor lengkap tidak berubah');
cek(lembar('1301', null) === 'sampul,biodata,nilai,lanjutan+bk+akhir', 'Rapor lengkap kelas VII: sampul, identitas, nilai, lanjutan');
// 2. Pilihan halaman.
cek(lembar('1301', { sampul: true, biodata: false, nilai: false, akhir: false }) === 'sampul', 'Hanya sampul');
cek(lembar('1301', { sampul: false, biodata: true, nilai: false, akhir: false }) === 'biodata', 'Hanya identitas peserta didik');
cek(lembar('1301', { sampul: false, biodata: false, nilai: true, akhir: false }) === 'nilai,lanjutan+bk', 'Hanya A. Nilai Akademik: tabel nilai dan BK, tanpa bagian B dst.');
cek(lembar('1302', { sampul: false, biodata: false, nilai: true, akhir: false }) === 'nilai', 'Hanya nilai, siswa tanpa BK: lembar lanjutan dibuang');
cek(lembar('1301', { sampul: false, biodata: false, nilai: false, akhir: true }) === 'lanjutan+akhir', 'Hanya B sampai Tanda Tangan: tanpa BK');
cek(lembar('1381', { sampul: true, biodata: true, nilai: true, akhir: true }) === 'nilai,lanjutan+bk+akhir', 'Kelas VIII: tidak ada sampul/identitas');
cek(/Wali Kelas,[\s\S]*Kepala Sekolah,/.test(p.ev(`buildSingleRaporHtml(db.siswa[0], true, { nilai: false, akhir: true })`)), 'Bagian akhir memuat tanda tangan');

// 3. Panel di menu Cetak Rapor.
p.ev(`navigate('cetak-rapor')`);
await sleep(20);
const tombol = [...p.doc.querySelectorAll('#main-content button')].find(b => b.textContent.includes('Cetak Massal'));
cek(!!tombol, 'Tombol Cetak Massal ada');
tombol.click();
await sleep(20);
const panel = p.doc.getElementById('cetak-massal-panel');
cek(!!panel && panel.querySelectorAll('[data-cm-nis]').length === 3, 'Panel menampilkan 3 siswa kelas VII A');
cek(panel.querySelectorAll('[data-cm-halaman]').length === 4, 'Kelas VII: 4 pilihan halaman');
cek(p.doc.getElementById('cm-ringkasan').textContent.includes('3 siswa'), 'Ringkasan awal: semua siswa');
// Kosongkan lalu pilih dua siswa, hanya halaman nilai.
p.ev(`cmPilihSemuaSiswa(false)`);
cek(p.doc.getElementById('cm-tombol-cetak').disabled, 'Tanpa siswa: tombol Cetak Terpilih nonaktif');
p.ev(`cmUbahSiswa('1301', true); cmUbahSiswa('1303', true); cmUbahHalaman('sampul', false); cmUbahHalaman('biodata', false); cmUbahHalaman('akhir', false);`);
cek(p.doc.getElementById('cm-ringkasan').textContent.includes('2 siswa akan dicetak: A. Nilai Akademik'), 'Ringkasan: 2 siswa, A. Nilai Akademik');
p.ev(`cetakRaporMassal(true)`);
await sleep(250);
const area = p.doc.getElementById('print-area');
cek(area.querySelectorAll('.rapor-paket').length === 2 && !area.querySelector('.rapor-cover') && !area.querySelector('.rapor-penutup'), 'Pratinjau: 2 siswa, tanpa sampul dan tanpa bagian B');
cek(area.textContent.includes('SISWA 1301') && area.textContent.includes('SISWA 1303') && !area.textContent.includes('SISWA 1302'), 'Hanya siswa yang dicentang');
cek(p.win.__dicetak === 1, 'Dialog cetak dipanggil');
cek(p.doc.getElementById('print-status-text').textContent.includes('Cetak massal 2 siswa'), 'Banner menyebut cetak massal');
cek(p.ev(`document.getElementById('aturan-halaman-rapor').textContent.includes('1303')`), 'Kaki halaman memakai siswa terpilih');
// Semua halaman dimatikan -> ditolak.
p.ev(`cmUbahHalaman('nilai', false)`);
cek(p.doc.getElementById('cm-tombol-cetak').disabled && p.doc.getElementById('cm-ringkasan').textContent.includes('Belum ada halaman'), 'Tanpa halaman: tombol nonaktif');
p.ev(`cetakRaporMassal(true)`);
cek(p.pesan.some(m => m.includes('minimal satu halaman')), 'Tanpa halaman: peringatan');
// Ganti kelas -> pilihan siswa direset ke kelas baru (akses ditolak untuk walas VII A).
p.ev(`selectedKelas = 'VIII A'; cetakMassal.nis = new Set(['1381']); cmUbahHalaman('nilai', true); cetakRaporMassal(true)`);
cek(p.pesan.some(m => m.includes('Akses kelas ditolak')), 'Walas kelas lain: akses ditolak');
p.close();
selesai('cetak-massal', galat);
