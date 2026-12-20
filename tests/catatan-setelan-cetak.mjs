// Uji (port e-Rapor SMK PR #24): catatan setelan jendela cetak Chrome di menu Cetak Rapor, tidak ikut tercetak.
// Jalankan: node tests/catatan-setelan-cetak.mjs [index.html]   (butuh jsdom@26)
import { bacaHtml, perangkat, pencatat } from './_bantu-cetak.mjs';

const html = bacaHtml(process.argv[2] || new URL('../index.html', import.meta.url));
const galat = [];
const { cek, selesai } = pencatat();
const p = await perangkat(html, null, { galat });
p.ev(`currentUser = { nama: 'Walas', role: 'walas', ampu: 'Wali Kelas VIII A', semester: '2026/2027 Ganjil', loginUsername: 'budi' };
  db.users = [{ username: 'budi', nama: 'Budi', role: 'walas', ampu: 'Wali Kelas VIII A' }];
  db.siswa = [{ nis: '1381', nisn: '2', nama: 'SISWA VIII', kelas: 'VIII A', nilaiMapel: { Matematika: { nilai: 80, deskripsi: 'baik' } } }];
  selectedKelas = 'VIII A'; navigate('cetak-rapor');`);
const catatan = p.doc.querySelector('[data-catatan-setelan-cetak]');
cek(!!catatan, 'Catatan setelan cetak tampil di Cetak Rapor');
const t = catatan?.textContent.replace(/\s+/g, ' ') || '';
cek(['A4', 'Halaman per lembar 1', 'Margin Default', 'Skala Default (100)', 'Setelan lainnya', 'periksa Skala'].every(x => t.includes(x)), 'Isi catatan: A4, 1 halaman per lembar, margin dan skala default');
cek(catatan?.classList.contains('no-print') && !catatan.closest('#print-area'), 'Catatan tidak ikut tercetak (no-print, di luar #print-area)');
p.close();
selesai('catatan-setelan-cetak', galat);
