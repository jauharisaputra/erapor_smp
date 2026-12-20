// Uji TTD kepala sekolah bersama (port e-Rapor SMK PR #13): admin mengunggah sekali, semua wali kelas
// di perangkat lain memakainya. Disimpan lewat baris khusus tab TP (saveTpScope), hanya dari akun admin.
// Jalankan: node tests/ttd-kepsek-bersama.mjs [index.html]   (butuh jsdom@26)
import { bacaHtml, buatServer, perangkat, login, pencatat, sleep, PNG_A, PNG_B } from './_bantu-cetak.mjs';

const html = bacaHtml(process.argv[2] || new URL('../index.html', import.meta.url));
const KEY = '__erapor_ttd_kepsek_v1__';
const users = [
  { username: 'admin.smp', password: 'x', nama: 'Admin SMP', role: 'admin', ampu: 'Kurikulum' },
  { username: 'noni', password: 'x', nama: 'Noni', role: 'walas', ampu: 'Wali Kelas VII A' },
  { username: 'budi', password: 'x', nama: 'Budi', role: 'walas', ampu: 'Wali Kelas VIII A' },
  { username: 'guru1', password: 'x', nama: 'Guru Satu', role: 'guru', ampu: 'Matematika (VII A)' },
];
const siswa = [
  { nis: '1301', nisn: '1', nama: 'SISWA VII', kelas: 'VII A' },
  { nis: '1381', nisn: '2', nama: 'SISWA VIII', kelas: 'VIII A' },
];
const nilai = [{ nis: '1301', mapel: 'Matematika', nilai_akhir: 80, deskripsi: 'baik' }, { nis: '1381', mapel: 'Matematika', nilai_akhir: 81, deskripsi: 'baik' }];
const sv = buatServer({ users, siswa, nilai });
const galat = [];
const { cek, selesai } = pencatat();
const baris = () => sv.tp.filter(t => t.mapel === KEY);
const adaTtd = (h, isi) => h.includes(`src="${isi}"`) && h.includes('alt="TTD Kepala Sekolah"');
const rapor = (p, nis) => p.ev(`buildSingleRaporHtml(db.siswa.find(s => s.nis === '${nis}'), true)`);
const panel = async (p, kelas) => { p.ev(`selectedKelas = '${kelas}'; showTtdPanel = true; navigate('cetak-rapor');`); await sleep(20); return p.doc.getElementById('main-content').textContent; };

// 0. Tanpa TTD bersama: perilaku lama (per browser) tetap, walas boleh mengunggah TTD kepsek di browsernya.
{
  const p = await perangkat(html, sv, { nama: 'W0', galat });
  await login(p, 'noni');
  const t = await panel(p, 'VII A');
  cek(t.includes('Unggah TTD Kepsek') && t.includes('Admin belum menyimpan TTD kepala sekolah'), 'Tanpa TTD bersama: walas tetap bisa mengatur TTD kepsek di browsernya');
  p.ev(`simpanGambarTtd('VII A', 'kepsek', ${JSON.stringify(PNG_B)})`);
  cek(adaTtd(rapor(p, '1301'), PNG_B), 'Tanpa TTD bersama: TTD kepsek lokal walas tercetak');
  cek(baris().length === 0, 'Walas tidak menulis TTD kepsek ke database');
  p.close();
}
// 1. Admin mengunggah TTD -> tersimpan sebagai baris khusus.
{
  const p = await perangkat(html, sv, { nama: 'ADM', galat });
  await login(p, 'admin.smp');
  p.ev(`selectedKelas = 'VII A'; simpanGambarTtd('VII A', 'kepsek', ${JSON.stringify(PNG_A)})`);
  await sleep(50);
  const b = baris();
  const data = b.length ? JSON.parse(b[0].deskripsi_tp.replace(/^\d+\/\d+\|/, '')) : null;
  cek(b.length === 1 && b[0].teacher_key === '__erapor__' && b[0].kelas === '' && data?.isi === PNG_A && data?.oleh === 'admin.smp', 'Admin: TTD kepsek tersimpan sebagai baris khusus (saveTpScope)');
  cek(adaTtd(rapor(p, '1301'), PNG_A), 'Admin: rapor memuat TTD kepsek');
  const t = await panel(p, 'VII A');
  cek(t.includes('tersimpan di database dan dipakai semua wali kelas'), 'Admin: status tersimpan di database');
  cek(!p.ev('JSON.stringify(db.tpList)').includes(KEY), 'Baris TTD tidak masuk daftar TP');
  cek(p.ev("localStorage.getItem('erapor_smp_ttd_kepsek_tertunda_v1')") === null, 'Tidak ada antrean tertunda setelah berhasil');
  p.close();
}
// 2. Walas perangkat lain (dengan TTD lama di browser) memakai TTD database; unggah kepsek tidak ditawarkan.
{
  const p = await perangkat(html, sv, { nama: 'W1', galat, local: { erapor_smp_sekolah_ttd_v1: JSON.stringify({ ttdKepsek: PNG_B, useDigitalSign: true }) } });
  await login(p, 'budi');
  const h = rapor(p, '1381');
  cek(adaTtd(h, PNG_A) && !h.includes(PNG_B), 'Walas VIII A: TTD lama di browser diganti TTD dari database');
  const t = await panel(p, 'VIII A');
  cek(!t.includes('Unggah TTD Kepsek') && t.includes('dipakai semua wali kelas'), 'Walas: unggah TTD kepsek disembunyikan, status dari database');
  p.ev(`simpanGambarTtd('VIII A', 'kepsek', ${JSON.stringify(PNG_B)})`);
  cek(adaTtd(rapor(p, '1381'), PNG_A), 'Walas tidak bisa menimpa TTD kepsek bersama');
  p.close();
}
// 3. Baris yang ditulis akun bukan admin diabaikan.
{
  const simpan = sv.tp.slice();
  sv.tp = sv.tp.filter(t => t.mapel !== KEY).concat([{ id_tp: 'TP1', mapel: KEY, teacher_key: '__erapor__', kelas: '', deskripsi_tp: '0/1|' + JSON.stringify({ jenis: 'kepsek', isi: PNG_B, oleh: 'guru1', waktu: new Date().toISOString() }) }]);
  const p = await perangkat(html, sv, { nama: 'W2', galat });
  await login(p, 'noni');
  cek(!adaTtd(rapor(p, '1301'), PNG_B), 'Baris TTD dari akun guru diabaikan');
  p.close();
  sv.tp = simpan;
}
// 4. Server gagal -> tertunda, dikirim ulang saat sinkron berikutnya.
{
  sv.mati = true;
  const p = await perangkat(html, sv, { nama: 'ADM2', galat });
  await login(p, 'admin.smp');
  p.ev(`simpanGambarTtd('VII A', 'kepsek', ${JSON.stringify(PNG_B)})`);
  await sleep(50);
  cek(!!p.ev("localStorage.getItem('erapor_smp_ttd_kepsek_tertunda_v1')"), 'Server gagal: TTD menunggu di browser admin');
  cek(p.ev('statusTtdKepsekBersama()').includes('belum'), 'Status menyebut belum terkirim');
  sv.mati = false;
  await p.ev('syncFromGoogleSheets()');
  await sleep(50);
  const data = JSON.parse(baris()[0].deskripsi_tp.replace(/^\d+\/\d+\|/, ''));
  cek(data.isi === PNG_B && p.ev("localStorage.getItem('erapor_smp_ttd_kepsek_tertunda_v1')") === null, 'Sinkron berikutnya: TTD tertunda terkirim');
  // 5. Admin menghapus -> semua kelas tanpa TTD kepsek.
  p.ev("selectedKelas = 'VII A'; hapusTtdKepsek()");
  await sleep(50);
  p.close();
  const q = await perangkat(html, sv, { nama: 'W3', galat, local: { erapor_smp_sekolah_ttd_v1: JSON.stringify({ ttdKepsek: PNG_A, useDigitalSign: true }) } });
  await login(q, 'noni');
  cek(!rapor(q, '1301').includes('alt="TTD Kepala Sekolah"'), 'Admin menghapus: rapor walas tanpa TTD kepsek');
  q.close();
}
// 6. Gambar panjang dipecah per 40.000 karakter dan dirakit kembali.
{
  const panjang = 'data:image/png;base64,' + 'A'.repeat(95000);
  const p = await perangkat(html, sv, { nama: 'ADM3', galat });
  await login(p, 'admin.smp');
  p.ev(`simpanGambarTtd('VII A', 'kepsek', ${JSON.stringify(panjang)})`);
  await sleep(50);
  cek(baris().length === 3, 'Gambar panjang dipecah menjadi 3 baris');
  p.close();
  const q = await perangkat(html, sv, { nama: 'W4', galat });
  await login(q, 'budi');
  cek(q.ev('db.sekolah.ttdKepsek') === panjang, 'Walas merakit gambar panjang dari potongan');
  q.close();
}
// 7. Mode lokal (tanpa Google Sheets): tidak ada panggilan server, perilaku lama.
{
  const p = await perangkat(html, null, { nama: 'LOK', galat });
  p.ev(`db.users = ${JSON.stringify(users)}; db.siswa = [{ nis: '1301', nisn: '1', nama: 'A', kelas: 'VII A', nilaiMapel: {} }];`);
  p.ev(`currentUser = { nama: 'Admin', role: 'admin', ampu: '', semester: '2026/2027 Ganjil', loginUsername: 'admin.smp' }`);
  p.ev(`selectedKelas = 'VII A'; simpanGambarTtd('VII A', 'kepsek', ${JSON.stringify(PNG_A)})`);
  cek(adaTtd(rapor(p, '1301'), PNG_A) && p.ev("localStorage.getItem('erapor_smp_ttd_kepsek_tertunda_v1')") === null, 'Mode lokal: TTD kepsek hanya di browser');
  p.close();
}
selesai('ttd-kepsek-bersama', galat);
