// Uji (port e-Rapor SMK PR #7): cetak rapor dan leger memakai nilai akhir yang tersimpan di Google Sheets,
// bukan draf yang belum disimpan di browser pencetak; tombol Muat Ulang Nilai di Cetak Rapor.
// Jalankan: node tests/cetak-nilai-tersimpan.mjs [index.html]   (butuh jsdom@26)
import { bacaHtml, buatServer, perangkat, login, pencatat, sleep } from './_bantu-cetak.mjs';

const html = bacaHtml(process.argv[2] || new URL('../index.html', import.meta.url));
const users = [
  { username: 'admin.smp', password: 'x', nama: 'Admin SMP', role: 'admin', ampu: 'Kurikulum' },
  { username: 'budi', password: 'x', nama: 'Budi', role: 'walas', ampu: 'Wali Kelas VIII A | Matematika (VIII A)' },
];
const siswa = [{ nis: '1381', nisn: '2', nama: 'SISWA VIII', kelas: 'VIII A' }];
const sv = buatServer({ users, siswa, nilai: [{ nis: '1381', mapel: 'Matematika', nilai_akhir: 70, deskripsi: 'Deskripsi tersimpan di Sheets.' }] });
const galat = [];
const { cek, selesai } = pencatat();
const nilaiCetak = p => {
  const d = p.doc.createElement('div');
  d.innerHTML = p.ev(`buildSingleRaporHtml(db.siswa.find(s => s.nis === '1381'), true)`);
  const tr = [...d.querySelectorAll('table.rapor-nilai tr')].find(r => r.textContent.includes('Matematika'));
  return tr ? [tr.cells[2].textContent.trim(), tr.cells[3].textContent.trim()] : null;
};

const p = await perangkat(html, sv, { nama: 'W', galat });
await login(p, 'budi');
cek(JSON.stringify(nilaiCetak(p)) === JSON.stringify(['70', 'Deskripsi tersimpan di Sheets.']), 'Tanpa draf: rapor memakai nilai Sheets');
// Draf yang belum disimpan di perangkat ini (NA 66) tidak boleh menimpa nilai resmi di rapor.
p.ev(`(() => { const s = db.siswa.find(x => x.nis === '1381'); catatDrafNilai(s, 'Matematika', { ...s.nilaiMapel.Matematika, nilai: 66, deskripsi: 'Deskripsi draf.' }); })()`);
cek(p.ev(`db.siswa[0].nilaiMapel.Matematika.nilai`) === 66, 'Draf terpasang di data input (layar input tetap menampilkan draf)');
cek(JSON.stringify(nilaiCetak(p)) === JSON.stringify(['70', 'Deskripsi tersimpan di Sheets.']), 'Dengan draf: rapor tetap mencetak nilai tersimpan 70');
cek(p.ev(`hitungRingkasNilai(db.siswa[0]).total`) === 70, 'Leger/peringkat memakai nilai tersimpan');
// Halaman Cetak Rapor: tombol Muat Ulang Nilai + keterangan sumber nilai.
p.ev(`selectedKelas = 'VIII A'; navigate('cetak-rapor')`);
const teks = p.doc.getElementById('main-content').textContent;
cek(teks.includes('Muat Ulang Nilai') && !!p.doc.querySelector('[data-sumber-nilai-rapor]'), 'Cetak Rapor: tombol Muat Ulang Nilai dan keterangan sumber nilai tampil');
// Guru menyimpan 75 dari laptop lain -> Muat Ulang Nilai memperbarui rapor.
sv.nilai = [{ nis: '1381', mapel: 'Matematika', nilai_akhir: 75, deskripsi: 'Deskripsi baru.' }];
const tombol = [...p.doc.querySelectorAll('button')].find(b => b.textContent.includes('Muat Ulang Nilai'));
await p.ev('(t) => muatUlangNilaiCetak(t)')(tombol);
await sleep(20);
cek(JSON.stringify(nilaiCetak(p)) === JSON.stringify(['75', 'Deskripsi baru.']), 'Muat Ulang Nilai: rapor memakai nilai terbaru dari Sheets');
cek(p.doc.getElementById('print-area').innerHTML.includes('Deskripsi baru.'), 'Pratinjau ikut diperbarui');
p.close();
// Mode lokal: draf di browser tetap dipakai (tidak ada Sheets), tombol tidak tampil.
const q = await perangkat(html, null, { nama: 'L', galat });
q.ev(`currentUser = { nama: 'Admin', role: 'admin', ampu: '', semester: '2026/2027 Ganjil', loginUsername: 'admin' };
  db.siswa = [{ nis: '1381', nisn: '2', nama: 'SISWA VIII', kelas: 'VIII A', nilaiMapel: { Matematika: { nilai: 70, deskripsi: 'lama' } } }];
  catatDrafNilai(db.siswa[0], 'Matematika', { nilai: 66, deskripsi: 'Deskripsi draf.' });
  selectedKelas = 'VIII A'; navigate('cetak-rapor');`);
cek(nilaiCetak(q)?.[0] === '66', 'Mode lokal: nilai di browser tetap dicetak');
cek(!q.doc.getElementById('main-content').textContent.includes('Muat Ulang Nilai'), 'Mode lokal: tombol Muat Ulang Nilai tidak tampil');
q.close();
selesai('cetak-nilai-tersimpan', galat);
