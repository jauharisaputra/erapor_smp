// Uji Atur Halaman Cetak (port e-Rapor SMK PR #22, #28, #29, #30, disesuaikan dengan rapor SMP): bagian rapor
// (A. Nilai Akademik, Layanan BK, B. Ekstrakurikuler, C. Ketidakhadiran, D. Catatan, E. Tanggapan, Tanda Tangan)
// per halaman, tempat tabel nilai pindah lembar, huruf tabel, logo latar; disimpan per kelas lewat baris khusus TP.
// Tanpa pengaturan rapor dicetak persis seperti sebelumnya. Pengukuran tinggi halaman (huruf dikecilkan) butuh
// browser sungguhan; lihat tests/cetak-chromium.mjs.
// Jalankan: node tests/atur-halaman-cetak.mjs [index.html]   (butuh jsdom@26)
import { bacaHtml, buatServer, perangkat, login, pencatat, sleep } from './_bantu-cetak.mjs';

const html = bacaHtml(process.argv[2] || new URL('../index.html', import.meta.url));
const KEY = '__erapor_atur_cetak_v1__';
const users = [
  { username: 'admin.smp', password: 'x', nama: 'Admin SMP', role: 'admin', ampu: 'Kurikulum' },
  { username: 'noni', password: 'x', nama: 'Noni', role: 'walas', ampu: 'Wali Kelas VII A' },
  { username: 'budi', password: 'x', nama: 'Budi', role: 'walas', ampu: 'Wali Kelas VIII A' },
];
const siswa = [
  { nis: '1301', nisn: '1', nama: 'SISWA SATU', kelas: 'VII A' },
  { nis: '1302', nisn: '2', nama: 'SISWA DUA', kelas: 'VII A' },
];
const mapel = ['Pendidikan Agama dan Budi Pekerti', 'Pendidikan Pancasila', 'Bahasa Indonesia', 'Matematika', 'Informatika', 'Bahasa Mandarin'];
const nilai = [
  ...mapel.map((m, i) => ({ nis: '1301', mapel: m, nilai_akhir: 80 + i, deskripsi: 'baik ' + i })),
  { nis: '1301', mapel: 'Bimbingan dan Konseling', nilai_akhir: 85, deskripsi: 'mengenali diri' },
  ...mapel.map((m, i) => ({ nis: '1302', mapel: m, nilai_akhir: 70 + i, deskripsi: 'cukup ' + i })),
];
const sv = buatServer({ users, siswa, nilai });
const galat = [];
const { cek, selesai } = pencatat();
const baris = () => sv.tp.filter(t => t.mapel === KEY);
const isiBaris = b => JSON.parse(b.deskripsi_tp.replace(/^\d+\/\d+\|/, ''));
const rapor = (p, nis, halaman = null) => { const d = p.doc.createElement('div'); d.innerHTML = p.ev(`buildSingleRaporHtml(db.siswa.find(s => s.nis === '${nis}'), true, ${JSON.stringify(halaman)})`); return d; };
// Ringkas susunan: tiap halaman atur -> daftar bagian.
const susunan = d => [...d.querySelectorAll('.rapor-halaman-atur')].map(g => g.dataset.halaman + ':' + [
  g.querySelector('h2')?.textContent.includes('LAPORAN') ? 'kop' : g.querySelector('h2')?.textContent.includes('Lanjutan') ? 'lanjut' : '',
  g.querySelector('.rapor-tabel-akademik') ? 'A' : '', g.querySelector('.rapor-bk') ? 'BK' : '',
  ...[...g.querySelectorAll('[data-bagian]')].map(x => x.dataset.bagian.replace(' ', '')),
].filter(Boolean).join('+')).join(' | ');

const p = await perangkat(html, sv, { nama: 'W', galat });
await login(p, 'noni');
p.ev(`selectedKelas = 'VII A'; navigate('cetak-rapor');`);
await sleep(20);

// 1. Tanpa pengaturan: rapor bawaan (hal-nilai + lanjutan), tidak ada tata letak atur.
const awal = p.ev(`buildSingleRaporHtml(db.siswa.find(s => s.nis === '1301'), true)`);
cek(!awal.includes('rapor-atur') && awal.includes('rapor-hal-nilai') && awal.includes('rapor-penutup') && !awal.includes('rapor-putus-lembar'), 'Tanpa pengaturan: susunan rapor lama');
cek(p.ev(`aturCetakTataLetakBawaan(aturCetakKelas('VII A'))`), 'Bawaan terdeteksi');
// Data lama (hanya logo) dibaca sebagai tata letak bawaan.
cek(p.ev(`JSON.stringify(normalAturCetak({ logo: false }))`) === JSON.stringify({ halaman: { A: 1, BK: 1, B: 2, C: 2, D: 2, E: 2, T: 2 }, jumlah: 2, huruf: 'otomatis', logo: false, putus: '' }), 'Data lama (logo saja) = tata letak bawaan + logo');
cek(p.ev(`normalAturCetak({ halaman: { A: 5 } })`) === null, 'Nomor halaman tidak valid ditolak');
// Logo mati saja tetap memakai susunan lama.
p.ev(`aturCetakUbahLogo(false)`);
cek(p.ev(`buildSingleRaporHtml(db.siswa.find(s => s.nis === '1301'), true)`) === awal, 'Logo mati saja: HTML rapor sama persis');
p.ev(`aturCetakUbahLogo(true)`);

// 2. Panel.
p.ev(`toggleAturHalamanPanel()`);
const panel = p.doc.getElementById('atur-halaman-panel');
cek(!!panel && panel.querySelectorAll('[data-atur-bagian]').length === 7 && panel.querySelectorAll('[data-atur-preset]').length === 4, 'Panel: 7 bagian, 3 pilihan cepat + Atur sendiri');
cek(p.doc.getElementById('atur-tombol-simpan').disabled, 'Belum ada perubahan: tombol Simpan nonaktif');
const putusPilihan = [...panel.querySelectorAll('[data-atur-putus] option')].map(o => o.textContent);
cek(putusPilihan[0].startsWith('Otomatis') && putusPilihan[1] === 'Nomor 2: Pendidikan Pancasila' && putusPilihan.at(-1) === 'Nomor 6: Bahasa Mandarin' && putusPilihan.length === 6, 'Pilihan pindah lembar: mapel bernilai kelas ini, tanpa nomor 1');

// 3. Preset "BK bersama bagian akhir".
p.ev(`aturCetakPilihPreset('bk-akhir')`);
let d = rapor(p, '1301');
cek(susunan(d) === '1:kop+A | 2:lanjut+BK+BC+D+E+T', `BK bersama bagian akhir: ${susunan(d)}`);
cek(d.querySelectorAll('.rapor-sheet').length === 3 && d.querySelector('.rapor-cover') && d.querySelectorAll('.rapor-sheet.rapor-atur').length === 1, 'Kelas VII: sampul, identitas, lalu satu lembar atur');
cek(d.querySelector('.rapor-sheet.rapor-atur').dataset.namaSiswa === 'SISWA SATU', 'Lembar atur menyimpan nama siswa (untuk peringatan)');
cek(!!d.querySelector('.rapor-pemisah-halaman.no-print'), 'Pratinjau: garis pemisah halaman (tidak dicetak)');
cek(p.doc.querySelector('[data-atur-preset="bk-akhir"]').className.includes('bg-teal-700') && !p.doc.getElementById('atur-tombol-simpan').disabled, 'Preset aktif ditandai, tombol Simpan aktif');
cek(p.doc.getElementById('atur-status').textContent.includes('belum disimpan'), 'Status: belum disimpan');
cek(p.doc.getElementById('print-area').querySelector('.rapor-atur') !== null, 'Pratinjau langsung memakai tata letak baru');
// Siswa tanpa BK: halaman 2 tetap ada (B dst.), tidak ada tabel BK.
cek(susunan(rapor(p, '1302')) === '1:kop+A | 2:lanjut+BC+D+E+T', 'Siswa tanpa BK: tanpa tabel BK');

// 4. Satu halaman, dan atur sendiri 3 halaman.
p.ev(`aturCetakPilihPreset('satu')`);
cek(susunan(rapor(p, '1301')) === '1:kop+A+BK+BC+D+E+T', 'Satu halaman: semua bagian di halaman 1');
p.ev(`aturCetakUbahJumlah(3); aturCetakUbahBagian('T', 3); aturCetakUbahBagian('C', 2); aturCetakUbahBagian('D', 2)`);
cek(susunan(rapor(p, '1301')) === '1:kop+A+BK+B+E | 2:lanjut+C+D | 3:lanjut+T', `Atur sendiri: ${susunan(rapor(p, '1301'))}`);
cek(p.doc.querySelector('[data-atur-preset="sendiri"]').className.includes('bg-teal-700'), 'Atur sendiri ditandai');
// Halaman yang hanya berisi BK tidak dicetak untuk siswa tanpa BK.
p.ev(`aturCetakKembalikanBawaan(); aturCetakUbahJumlah(3); aturCetakUbahBagian('BK', 2); aturCetakUbahBagian('B', 3); aturCetakUbahBagian('C', 3); aturCetakUbahBagian('D', 3); aturCetakUbahBagian('E', 3); aturCetakUbahBagian('T', 3)`);
cek(susunan(rapor(p, '1301')) === '1:kop+A | 2:lanjut+BK | 3:lanjut+BC+D+E+T' && susunan(rapor(p, '1302')) === '1:kop+A | 3:lanjut+BC+D+E+T', 'Halaman berisi BK saja dilewati untuk siswa tanpa BK');
// Jumlah halaman dikurangi: bagian di halaman yang hilang pindah ke halaman terakhir.
p.ev(`aturCetakUbahJumlah(2)`);
cek(p.ev(`JSON.stringify(aturCetakKelas('VII A').halaman)`) === JSON.stringify({ A: 1, BK: 2, B: 2, C: 2, D: 2, E: 2, T: 2 }), 'Jumlah halaman dikurangi: bagian pindah ke halaman terakhir');

// 5. Tempat tabel nilai pindah lembar.
p.ev(`aturCetakKembalikanBawaan(); aturCetakUbahPutus('Matematika')`);
d = rapor(p, '1301');
const putus = [...d.querySelectorAll('.rapor-putus-lembar')];
cek(!p.ev(`aturCetakTataLetakBawaan(aturCetakKelas('VII A'))`) && putus.length === 1 && putus[0].tagName === 'TR' && putus[0].textContent.includes('Matematika'), 'Pindah lembar mulai Matematika: satu baris bertanda');
p.ev(`aturCetakUbahPutus('Bahasa Mandarin')`);
d = rapor(p, '1301');
const pm = d.querySelector('.rapor-putus-lembar');
cek(pm && pm.classList.contains('rapor-kelompok') && pm.textContent.includes('Pilihan'), 'Mapel pertama kelompok: judul kelompok ikut pindah lembar');
cek(!d.querySelector('.rapor-bk .rapor-putus-lembar'), 'Tabel BK tidak diberi tanda pindah lembar');
p.ev(`aturCetakUbahPutus('')`);

// 6. Simpan -> baris khusus; perangkat lain memakainya; cetak massal mengikuti.
p.ev(`aturCetakPilihPreset('bk-akhir')`);
await p.ev(`tombolSimpanAturCetak()`);
await sleep(30);
const b = baris();
cek(b.length === 1 && b[0].kelas === 'VII A' && isiBaris(b[0]).halaman.BK === 2 && isiBaris(b[0]).oleh === 'noni' && !!isiBaris(b[0]).waktu, 'Simpan: baris khusus kelas VII A dengan tata letak, oleh, waktu');
cek(p.doc.getElementById('atur-status').textContent.includes('tersimpan di database') && p.doc.getElementById('atur-tombol-simpan').disabled, 'Status tersimpan, tombol Simpan nonaktif lagi');
cek([...p.doc.querySelectorAll('#main-content button')].some(x => x.textContent.includes('Atur Halaman Cetak (Diubah)')), 'Tombol menu menandai (Diubah)');
p.close();

const q = await perangkat(html, sv, { nama: 'ADM', galat });
await login(q, 'admin.smp');
q.ev(`selectedKelas = 'VII A'; navigate('cetak-rapor');`);
await sleep(20);
cek(susunan(rapor(q, '1301')) === '1:kop+A | 2:lanjut+BK+BC+D+E+T', 'Perangkat lain (admin): memakai tata letak tersimpan');
const bagianMassal = JSON.parse(q.ev(`JSON.stringify(bagianCetakBerlaku('VII A').map(b => b.key))`));
cek(bagianMassal.join(',') === 'sampul,biodata,hal1,hal2', 'Cetak Massal: pilihan Laporan Halaman 1 dan 2');
d = rapor(q, '1301', { sampul: false, biodata: false, hal1: false, hal2: true });
cek(susunan(d) === '2:lanjut+BK+BC+D+E+T' && d.querySelectorAll('.rapor-sheet').length === 1, 'Cetak Massal halaman 2 saja: diawali judul Lanjutan Rapor');
cek(JSON.parse(q.ev(`JSON.stringify(bagianCetakBerlaku('VIII A').map(b => b.key))`)).join(',') === 'nilai,akhir', 'Kelas lain tetap bawaan');
// Kenaikan (semester Genap) ikut blok tanda tangan.
q.ev(`currentUser.semester = '2026/2027 Genap'; db.siswa.find(s => s.nis === '1301').kenaikan = 'Naik ke kelas VIII'`);
const t = rapor(q, '1301').querySelector('[data-bagian="T"]');
cek(t && t.textContent.includes('KEPUTUSAN') && t.textContent.includes('Naik ke kelas VIII') && t.textContent.includes('Kepala Sekolah'), 'Semester Genap: keputusan kenaikan bersama tanda tangan');
q.ev(`currentUser.semester = '2026/2027 Ganjil'`);
// Kembalikan ke bawaan dan simpan.
q.ev(`showAturHalamanPanel = true; navigate('cetak-rapor'); aturCetakKembalikanBawaan()`);
await q.ev(`tombolSimpanAturCetak()`);
cek(isiBaris(baris()[0]).halaman.BK === 1 && isiBaris(baris()[0]).oleh === 'admin.smp', 'Admin mengembalikan ke bawaan dan menyimpan');
q.close();

// 7. Walas kelas lain tidak bisa mengubah; baris dari akun tak berhak diabaikan.
const r = await perangkat(html, sv, { nama: 'W2', galat });
await login(r, 'budi');
r.ev(`selectedKelas = 'VII A'; aturCetakPilihPreset('satu')`);
cek(r.ev(`aturCetakSementara.has('VII A')`) === false, 'Walas VIII A tidak bisa mengubah VII A');
cek((await r.ev(`simpanAturCetakKelas('VII A')`)).ok === false, 'Walas VIII A tidak bisa menyimpan VII A');
r.close();
sv.tp = sv.tp.filter(x => x.mapel !== KEY).concat([{ id_tp: 'TP1', mapel: KEY, teacher_key: '__erapor__', kelas: 'VII A', deskripsi_tp: '0/1|' + JSON.stringify({ kelas: 'VII A', halaman: { A: 1, BK: 1, B: 1, C: 1, D: 1, E: 1, T: 1 }, jumlah: 1, oleh: 'budi', waktu: new Date().toISOString() }) }]);
const w = await perangkat(html, sv, { nama: 'W3', galat });
await login(w, 'noni');
cek(w.ev(`aturCetakTataLetakBawaan(aturCetakKelas('VII A'))`), 'Baris dari walas kelas lain diabaikan');
w.close();
selesai('atur-halaman-cetak', galat);
