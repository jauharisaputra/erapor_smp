// Uji (port e-Rapor SMK PR #17): TTD wali kelas, TTD kepala sekolah, dan stempel di cetak rapor mengikuti ukuran
// ruang tanda tangan (tinggi dalam persen dari kotak .ruang-ttd, rasio gambar tetap), bukan ukuran piksel tetap.
// Jalankan: node tests/ttd-proporsional.mjs [index.html]   (butuh jsdom@26)
import { bacaHtml, perangkat, pencatat, PNG_A } from './_bantu-cetak.mjs';

const html = bacaHtml(process.argv[2] || new URL('../index.html', import.meta.url));
const galat = [];
const { cek, selesai } = pencatat();
const p = await perangkat(html, null, { galat });
p.ev(`currentUser = { nama: 'Admin', role: 'admin', ampu: '', semester: '2026/2027 Ganjil', loginUsername: 'admin' };
  db.siswa = [{ nis: '1301', nisn: '1', nama: 'SISWA VII', kelas: 'VII A', nilaiMapel: { Matematika: { nilai: 80, deskripsi: 'baik' } } },
              { nis: '1381', nisn: '2', nama: 'SISWA VIII', kelas: 'VIII A', nilaiMapel: { Matematika: { nilai: 81, deskripsi: 'baik' } } }];
  db.sekolah.useDigitalSign = true; db.sekolah.ttdKepsek = ${JSON.stringify(PNG_A + '#kepsek')}; db.sekolah.stempelSekolah = ${JSON.stringify(PNG_A + '#stempel')};
  db.sekolah.ttdWalasPerKelas = { 'VII A': ${JSON.stringify(PNG_A + '#walas')}, 'VIII A': ${JSON.stringify(PNG_A + '#walas')} };`);
const render = nis => { const d = p.doc.createElement('div'); d.innerHTML = p.ev(`buildSingleRaporHtml(db.siswa.find(x => x.nis === '${nis}'), true)`); return d; };
const pct = v => /^-?\d+(\.\d+)?%$/.test(v);
function cekTtd(img, label) {
  cek(!!img, `${label}: gambar ada`);
  if (!img) return;
  cek(img.style.height === '100%' && img.style.objectFit === 'contain' && img.style.position === 'absolute', `${label}: tinggi 100% ruang, rasio dijaga (contain)`);
  cek(!/px/.test(img.style.height) && !/\d+px/.test(img.style.maxWidth || ''), `${label}: tanpa ukuran piksel tetap`);
  cek(img.parentElement.classList.contains('ruang-ttd') && img.parentElement.style.position === 'relative', `${label}: di dalam kotak ruang-ttd`);
}
function cekStempel(img, label) {
  cek(!!img, `${label}: stempel ada`);
  if (!img) return;
  cek(pct(img.style.height) && img.style.width === 'auto' && pct(img.style.top), `${label}: tinggi/posisi stempel dalam persen, lebar otomatis (tidak gepeng)`);
  const kepsek = img.parentElement.querySelector('img[alt^="TTD Kep"]');
  cek(!!kepsek && Number(img.style.zIndex) < Number(kepsek.style.zIndex), `${label}: stempel di bawah TTD kepsek, satu ruang`);
}
const vii = render('1301');
const ruangId = vii.querySelector('.ruang-ttd-identitas');
cek(!!ruangId && ruangId.style.flex.startsWith('1 1') && ruangId.style.minHeight === '64px', 'Identitas kelas VII: ruang TTD mengisi sisa tinggi kolom di samping foto');
cekTtd(ruangId?.querySelector('img[alt="TTD Kepsek"]'), 'Identitas TTD kepsek');
cekStempel(ruangId?.querySelector('img[alt="Stempel"]'), 'Identitas stempel');
cek(/translateX\(-\d+%\)/.test(ruangId?.querySelector('img[alt="Stempel"]')?.style.transform || ''), 'Identitas: stempel tetap menimpa sudut pas foto');
cek(ruangId?.nextElementSibling && !ruangId.nextElementSibling.querySelector('img') && ruangId.nextElementSibling.textContent.trim().length > 0, 'Identitas: nama kepsek di bawah ruang TTD');
for (const [nis, label] of [['1301', 'VII A'], ['1381', 'VIII A']]) {
  const d = nis === '1301' ? vii : render(nis);
  cekTtd(d.querySelector('img[alt="TTD Wali Kelas"]'), `Rapor ${label} TTD wali kelas`);
  cekTtd(d.querySelector('img[alt="TTD Kepala Sekolah"]'), `Rapor ${label} TTD kepsek`);
  cekStempel(d.querySelector('img[alt="Stempel Sekolah"]'), `Rapor ${label} stempel`);
  const ruang = d.querySelector('img[alt="TTD Wali Kelas"]')?.parentElement;
  cek(ruang?.style.height === '64px', `Rapor ${label}: ruang TTD setinggi ruang Orang Tua/Wali (64px)`);
}
p.ev('db.sekolah.useDigitalSign = false');
const mati = render('1301');
cek(mati.querySelectorAll('img.ttd-rapor, img.stempel-rapor').length === 0 && mati.querySelectorAll('.ruang-ttd').length === 3, 'TTD digital mati: tanpa gambar, ruang tanda tangan basah tetap ada');
p.close();
selesai('ttd-proporsional', galat);
