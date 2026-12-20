// Uji menu "Progres Pengisian Rapor" (diporting dari e-Rapor SMK) untuk e-Rapor SMP.
// Jalankan: node tests/progres-rapor.mjs index.html  (butuh jsdom@26)
import { bacaHtml, buatServer, perangkat, masuk, pemeriksa, u, nilaiBaris, siswaBaris, sleep } from './_menu-admin-jsdom.mjs';

const html = bacaHtml(process.argv);
const MTK = 'Matematika', ING = 'Bahasa Inggris', IPS = 'Ilmu Pengetahuan Sosial', KODING = 'Koding dan Kecerdasan Artifisial',
  BK = 'Bimbingan dan Konseling', MANDARIN = 'Bahasa Mandarin';
const users = [
  u('jauhari.saputra', 'Jauhari Saputra, S.Kom.', 'admin', 'Administrator Aplikasi e-Rapor'),
  u('noni', 'Noni, S.Pd', 'walas', 'Wali Kelas VII A | Matematika (VII A, VII B)'),
  u('lena.sadikin', 'Lena Sadikin, S.Kom', 'walas', 'Wali Kelas VIII A | Informatika'),
  u('reweni', 'Reweni, S.Pd', 'guru', 'Guru Mata Pelajaran'),
  u('along', 'Along, S.Pd', 'guru', 'Bahasa Inggris (Kelas VII, VIII, IX)'),
  u('novelia', 'Novelia, B.Ed', 'guru', 'Mandarin'),
  u('merry', 'Merry Monalisa, M.Pd', 'guru', 'Matematika kelas VIII'),
];
const siswa = [
  siswaBaris('701', 'ANDI', 'VII A'), siswaBaris('702', 'BUDI', 'VII A'), siswaBaris('703', 'CICI', 'VII A'),
  siswaBaris('711', 'DODI', 'VII B'), siswaBaris('712', 'EKA', 'VII B'),
  siswaBaris('801', 'FANI', 'VIII A'), siswaBaris('802', 'GITA', 'VIII A'),
];
const nilai = [
  ...['701', '702', '703'].map(n => nilaiBaris(n, MTK, 80)),
  nilaiBaris('701', ING, 85), nilaiBaris('702', ING, 0),
  ...['701', '702', '703'].map(n => nilaiBaris(n, IPS, 0)),
  nilaiBaris('801', MTK, 90),
];
// VII B Bahasa Indonesia disimpan akun Reweni (penanda pengaturan guru di komponen_json, seperti aplikasi).
import { createHash } from 'node:crypto';
const idReweni = createHash('sha256').update('erapor-smp/reweni').digest('hex');
const komponenReweni = JSON.stringify({ pengaturanGuru: { [`${idReweni}/2026/2027 Ganjil`]: { disimpanPada: 1765000000000, revisi: 1, config: { kkm: 70, jumlahTp: 2 } } } });
nilai.push(nilaiBaris('711', 'Bahasa Indonesia', 82, { komponen_json: komponenReweni }));
const tpList = [
  { id_tp: 'TP1', teacher_key: 'reweni', kelas: 'VII A', mapel: IPS, deskripsi_tp: 'memahami interaksi sosial' },
];
const server = buatServer({ users, siswa, nilai, tpList });
const st = pemeriksa();
const { check } = st;

// 1. Admin: semua kelas
{
  const d = await perangkat(html, server, 'ADMIN');
  await masuk(d, 'jauhari.saputra');
  check(!!d.doc.getElementById('nav-progres-rapor'), 'Menu Progres Pengisian Rapor ada di sidebar admin');
  const urutMenu = [...d.doc.querySelectorAll('#sidebar-menu .nav-btn')].map(b => b.id.replace('nav-', ''));
  check(urutMenu.indexOf('progres-rapor') === urutMenu.indexOf('leger') + 1, 'Menu Progres tepat setelah Leger');
  check(d.ev('!!sinkronProgresTerakhir'), 'Waktu sinkron progres tercatat setelah login');
  d.ev(`kelasProgres = 'VII A'; navigate('progres-rapor')`);
  const b = d.ev(`dataProgresRapor(['VII A']).map(b => ({ mapel: b.mapel, terisi: b.terisi, total: b.total, status: b.status, guru: b.pengampu.map(g => g.nama) }))`);
  const cari = m => b.find(x => x.mapel === m);
  check(cari(MTK)?.terisi === 3 && cari(MTK)?.status === 'lengkap', 'Matematika VII A: 3/3 lengkap');
  check(cari(ING)?.terisi === 1 && cari(ING)?.status === 'sebagian', 'Bahasa Inggris VII A: 1/3 (nilai 0 tidak dihitung terisi)');
  check(cari(IPS)?.terisi === 0 && cari(IPS)?.status === 'kosong', 'IPS VII A: belum mulai');
  check(JSON.stringify(cari(MTK)?.guru) === '["Noni, S.Pd"]', `Pengampu Matematika VII A dari Ampu: ${JSON.stringify(cari(MTK)?.guru)}`);
  check(JSON.stringify(cari(ING)?.guru) === '["Along, S.Pd"]', 'Pengampu Bahasa Inggris dari Ampu "Bahasa Inggris (Kelas VII, VIII, IX)"');
  check(JSON.stringify(cari(MANDARIN)?.guru) === '["Novelia, B.Ed"]', 'Alias "Mandarin" di Ampu dikenali untuk Bahasa Mandarin');
  check(JSON.stringify(cari(IPS)?.guru) === '["Reweni, S.Pd"]', 'Ampu "Guru Mata Pelajaran": pengampu IPS dari pemilik TP kelas itu (Reweni)');
  check(!cari(KODING) && !cari(BK), 'Koding (pilihan) dan BK tanpa guru dan nilai tidak ditampilkan');
  const bi7b = d.ev(`dataProgresRapor(['VII B']).find(b => b.mapel === 'Bahasa Indonesia')`);
  check(JSON.stringify(bi7b?.pengampu.map(g => g.nama)) === '["Reweni, S.Pd"]' && bi7b.terisi === 1, 'Pengampu Bahasa Indonesia VII B dari akun yang terakhir menyimpan nilai (Reweni)');
  check(cari(MTK)?.total === 3, 'Total siswa per kelas benar');
  const b8 = d.ev(`dataProgresRapor(['VIII A']).find(b => b.mapel === 'Matematika').pengampu.map(g => g.nama)`);
  check(JSON.stringify(b8) === '["Merry Monalisa, M.Pd"]', 'Ampu "Matematika kelas VIII" hanya berlaku di kelas VIII (bukan Noni)');
  const teks = d.doc.getElementById('main-content').textContent;
  check(teks.includes('Progres Pengisian Rapor') && teks.includes('Belum mulai') && d.doc.querySelectorAll('#tabel-progres-rapor tbody tr').length === b.length, 'Tabel progres tampil sesuai data');
  d.ev(`statusProgres = 'kosong'; navigate('progres-rapor')`);
  const baris = [...d.doc.querySelectorAll('#tabel-progres-rapor tbody tr')].map(tr => tr.textContent);
  check(baris.length > 0 && baris.every(t => t.includes('Belum mulai')), 'Filter status "Belum mulai" bekerja');
  d.ev(`statusProgres = 'semua'; kelasProgres = 'ALL'; navigate('progres-rapor')`);
  const opsi = [...d.doc.querySelectorAll('#pilih-kelas-progres option')].map(o => o.value);
  check(JSON.stringify(opsi) === '["ALL","VII A","VII B","VIII A"]', `Admin: pilihan semua kelas (${JSON.stringify(opsi)})`);
  d.ev('cetakProgresRapor()');
  check(d.win.__print === 1, 'Ekspor PDF membuka dialog cetak');
  check(d.galat.length === 0, 'Tanpa galat skrip');
  d.close();
}

// 2. Wali kelas hanya kelasnya
{
  const d = await perangkat(html, server, 'WALAS');
  await masuk(d, 'noni');
  d.ev(`navigate('progres-rapor')`);
  const opsi = [...d.doc.querySelectorAll('#pilih-kelas-progres option')].map(o => o.value);
  check(JSON.stringify(opsi) === '["VII A"]', `Walas VII A hanya melihat kelasnya (${JSON.stringify(opsi)})`);
  const kelas = d.ev(`[...new Set(dataProgresRapor(getDaftarKelas()).map(b => b.kelas))]`);
  check(JSON.stringify(kelas) === '["VII A"]', 'Data kelas lain tidak ikut walau diminta');
  d.close();
}

// 3. Guru mapel tidak punya menu
{
  const d = await perangkat(html, server, 'GURU');
  await masuk(d, 'along');
  check(!d.doc.getElementById('nav-progres-rapor'), 'Guru mapel tidak melihat menu Progres');
  d.win.__alert.length = 0;
  d.ev(`navigate('progres-rapor')`);
  check(d.win.__alert.some(a => /ditolak/i.test(a)), 'Navigasi langsung oleh guru ditolak');
  d.close();
}

// 4. Sinkronkan nilai memuat nilai terbaru
{
  const d = await perangkat(html, server, 'ADMIN2');
  await masuk(d, 'jauhari.saputra');
  server.nilai.push(nilaiBaris('703', ING, 70));
  d.ev(`kelasProgres = 'VII A'; navigate('progres-rapor')`);
  const tombol = [...d.doc.querySelectorAll('#main-content button')].find(b => /Sinkronkan/.test(b.textContent));
  tombol.click();
  for (let i = 0; i < 60 && d.ev('syncSedangJalan'); i++) await sleep(50);
  await sleep(50);
  const ing = d.ev(`dataProgresRapor(['VII A']).find(b => b.mapel === 'Bahasa Inggris').terisi`);
  check(ing === 2, `Setelah Sinkronkan nilai, Bahasa Inggris VII A terisi 2 (${ing})`);
  d.close();
}
console.log(st.ok ? '\nSEMUA LULUS' : '\nADA YANG GAGAL');
process.exit(st.ok ? 0 : 1);
