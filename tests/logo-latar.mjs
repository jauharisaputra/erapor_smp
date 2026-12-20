// Uji logo latar rapor (port e-Rapor SMK PR #2, #3, #23): watermark logo Yayasan Filadelfia di setiap halaman cetak,
// satu logo per halaman di pratinjau, dan pilihan "Pakai logo sekolah di latar halaman" (menu Atur Halaman Cetak)
// per kelas yang tersimpan ke tab TP (baris khusus __erapor_atur_cetak_v1__) hanya dari admin atau wali kelas itu.
// Jalankan: node tests/logo-latar.mjs [index.html]   (butuh jsdom@26)
import { bacaHtml, buatServer, perangkat, login, pencatat, sleep } from './_bantu-cetak.mjs';

const html = bacaHtml(process.argv[2] || new URL('../index.html', import.meta.url));
const KEY = '__erapor_atur_cetak_v1__';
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
const sv = buatServer({ users, siswa });
const galat = [];
const { cek, selesai } = pencatat();
const baris = () => sv.tp.filter(t => t.mapel === KEY);
const buka = async (p, kelas) => { p.ev(`selectedKelas = '${kelas}'; navigate('cetak-rapor'); cetakRaporSekelas();`); await sleep(30); };
const tanpaLogo = p => p.doc.getElementById('print-area').classList.contains('tanpa-logo-latar');
// Ubah logo di panel Atur Halaman Cetak lalu tekan Simpan untuk Kelas Ini.
const ubahLogo = async (p, pakai) => { p.ev(`showAturHalamanPanel = true; aturCetakUbahLogo(${pakai})`); await p.ev('tombolSimpanAturCetak()'); await sleep(20); };
const status = p => p.doc.getElementById('atur-status')?.textContent || '';

// 0. Gaya watermark dan elemennya ada; logo sama dengan logo sekolah e-Rapor SMK (Yayasan Filadelfia).
{
  const p = await perangkat(html, sv, { nama: 'W0', galat });
  const gaya = p.doc.getElementById('watermark-rapor-style');
  cek(!!gaya && /--logo-watermark-rapor: url\("data:image\/png;base64,/.test(gaya.textContent), 'Gaya watermark dengan logo tertanam');
  cek(p.doc.body.firstElementChild?.id === 'watermark-rapor', 'Elemen #watermark-rapor di awal body');
  cek(/@media print[\s\S]*#watermark-rapor[\s\S]*position: fixed/.test(gaya.textContent), 'Saat cetak watermark fixed (diulang di setiap halaman)');
  // 1. Bawaan (belum ada pengaturan): logo latar dipakai, sama seperti SMK.
  await login(p, 'noni');
  await buka(p, 'VII A');
  cek(!tanpaLogo(p), 'Bawaan: logo latar dipakai');
  p.ev('toggleAturHalamanPanel()');
  const kotak = p.doc.querySelector('[data-atur-logo]');
  cek(!!kotak && kotak.checked, 'Walas: pilihan logo latar di Atur Halaman Cetak, tercentang');
  // 2. Walas mematikan logo: pratinjau langsung berubah, lalu disimpan ke database.
  p.ev('aturCetakUbahLogo(false)');
  cek(tanpaLogo(p) && p.doc.querySelector('[data-atur-logo]').checked === false && status(p).includes('belum disimpan'), 'Logo dimatikan: pratinjau langsung berubah, status belum disimpan');
  cek(baris().length === 0, 'Belum disimpan: belum ada baris di database');
  await p.ev('tombolSimpanAturCetak()');
  await sleep(30);
  cek(tanpaLogo(p), 'Logo dimatikan: pratinjau memakai tanpa-logo-latar');
  cek(p.doc.querySelectorAll('#print-area .rapor-logo-layar').length === 0, 'Logo dimatikan: tidak ada logo pratinjau');
  const b = baris();
  const data = b.length ? JSON.parse(b[0].deskripsi_tp.replace(/^\d+\/\d+\|/, '')) : null;
  cek(b.length === 1 && b[0].kelas === 'VII A' && b[0].teacher_key === '__erapor__' && data?.logo === false && data?.oleh === 'noni' && !!data?.waktu, 'Tersimpan sebagai baris khusus kelas VII A (oleh, waktu)');
  cek(status(p).includes('tersimpan di database'), 'Status: tersimpan di database');
  cek(!p.ev('JSON.stringify(db.tpList)').includes(KEY), 'Baris pengaturan tidak masuk daftar TP');
  p.close();
}
// 3. Perangkat lain: admin melihat VII A tanpa logo, VIII A tetap dengan logo.
{
  const p = await perangkat(html, sv, { nama: 'ADM', galat });
  await login(p, 'admin.smp');
  await buka(p, 'VII A');
  p.ev('showAturHalamanPanel = true'); await buka(p, 'VII A');
  cek(tanpaLogo(p) && !p.doc.querySelector('[data-atur-logo]').checked, 'Perangkat lain: VII A tanpa logo latar');
  await buka(p, 'VIII A');
  cek(!tanpaLogo(p), 'Kelas lain tidak terpengaruh');
  // Admin menyalakan lagi VII A.
  await buka(p, 'VII A');
  await ubahLogo(p, true);
  const data = JSON.parse(baris()[0].deskripsi_tp.replace(/^\d+\/\d+\|/, ''));
  cek(data.logo === true && data.oleh === 'admin.smp' && !tanpaLogo(p), 'Admin dapat menyalakan kembali logo latar');
  p.close();
}
// 4. Walas kelas lain tidak dapat mengubah; baris dari akun yang tidak berhak diabaikan.
{
  const p = await perangkat(html, sv, { nama: 'W1', galat });
  await login(p, 'budi');
  p.ev(`selectedKelas = 'VII A'; aturCetakUbahLogo(false)`);
  await p.ev('simpanAturCetakKelas()');
  await sleep(30);
  cek(JSON.parse(baris()[0].deskripsi_tp.replace(/^\d+\/\d+\|/, '')).logo === true, 'Walas VIII A tidak dapat mengubah VII A');
  p.close();
  sv.tp = sv.tp.filter(t => t.mapel !== KEY).concat([{ id_tp: 'TP1', mapel: KEY, teacher_key: '__erapor__', kelas: 'VII A', deskripsi_tp: '0/1|' + JSON.stringify({ kelas: 'VII A', logo: false, oleh: 'guru1', waktu: new Date().toISOString() }) },
    { id_tp: 'TP1', mapel: KEY, teacher_key: '__erapor__', kelas: 'VIII A', deskripsi_tp: '0/1|' + JSON.stringify({ kelas: 'VIII A', logo: false, oleh: 'noni', waktu: new Date().toISOString() }) }]);
  const q = await perangkat(html, sv, { nama: 'W2', galat });
  await login(q, 'noni');
  cek(q.ev("aturCetakKelas('VII A').logo") === true, 'Baris dari akun guru diabaikan');
  cek(q.ev("aturCetakKelas('VIII A').logo") === true, 'Baris dari walas kelas lain diabaikan');
  q.close();
}
// 5. Server gagal: berlaku sementara di perangkat ini dan memberi pesan.
{
  sv.mati = true;
  const p = await perangkat(html, sv, { nama: 'W3', galat });
  await login(p, 'noni');
  await buka(p, 'VII A');
  await ubahLogo(p, false);
  cek(tanpaLogo(p) && status(p).includes('belum tersimpan'), 'Server gagal: berlaku sementara dengan pesan');
  sv.mati = false;
  p.close();
}
// 6. Mode lokal: pengaturan tersimpan di browser.
{
  const p = await perangkat(html, null, { nama: 'LOK', galat });
  p.ev(`db.users = ${JSON.stringify(users)}; db.siswa = [{ nis: '1301', nisn: '1', nama: 'A', kelas: 'VII A', nilaiMapel: {} }];`);
  p.ev(`currentUser = { nama: 'Noni', role: 'walas', ampu: 'Wali Kelas VII A', semester: '2026/2027 Ganjil', loginUsername: 'noni' }`);
  await buka(p, 'VII A');
  await ubahLogo(p, false);
  const cache = JSON.parse(p.ev("localStorage.getItem('erapor_smp_atur_cetak_v1')") || '{}');
  cek(cache['VII A']?.logo === false && cache['VII A']?.sumber === 'browser' && tanpaLogo(p), 'Mode lokal: tersimpan di browser');
  p.close();
}
// 7. Guru mapel tidak melihat saklar aktif.
{
  const p = await perangkat(html, sv, { nama: 'G', galat });
  await login(p, 'guru1');
  cek(p.ev("bolehKelasWalas('VII A')") === false, 'Guru mapel bukan pengatur cetak');
  p.close();
}
selesai('logo-latar', galat);
