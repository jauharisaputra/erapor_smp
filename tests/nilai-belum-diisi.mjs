// Uji menu "Nilai Belum Diisi & Pengingat" (diporting dari e-Rapor SMK PR #11) untuk e-Rapor SMP:
// daftar nilai kosong/0 per kelas-mapel dan pesan WhatsApp per guru (hanya salin / tautan tanpa nomor).
// Jalankan: node tests/nilai-belum-diisi.mjs index.html  (butuh jsdom@26)
import { bacaHtml, buatServer, perangkat, masuk, pemeriksa, u, nilaiBaris, siswaBaris, sleep } from './_menu-admin-jsdom.mjs';

const html = bacaHtml(process.argv);
const users = [
  u('jauhari.saputra', 'Jauhari Saputra, S.Kom.', 'admin', 'Administrator Aplikasi e-Rapor'),
  u('noni', 'Noni, S.Pd', 'walas', 'Wali Kelas VII A | Matematika (VII A, VII B)'),
  u('hevan.artur', 'Hevan Artur, S.Pd', 'walas', 'Wali Kelas VII B'),
  u('along', 'Along, S.Pd', 'guru', 'Bahasa Inggris (Kelas VII, VIII, IX)'),
  u('reweni', 'Reweni, S.Pd', 'guru', 'IPA & IPS (VII A)'),
  u('surianto', 'Surianto, S.Pd.K', 'guru', 'Waka Kesiswaan | IPS kelas VII'),
  u('novelia', 'Novelia, B.Ed', 'guru', 'Bahasa Mandarin'),
  u('fajar.sharon', 'Fajar Sharon Ginting, S.Pd', 'guru', 'Guru Mata Pelajaran'),
];
const siswa = [
  siswaBaris('701', 'ANDI', 'VII A'), siswaBaris('702', 'BUDI', 'VII A'), siswaBaris('703', 'CICI', 'VII A'), siswaBaris('704', 'DEDE', 'VII A'),
  siswaBaris('711', 'EKA', 'VII B'), siswaBaris('712', 'FIFI', 'VII B'),
];
const WAJIB = ['Pendidikan Agama dan Budi Pekerti', 'Pendidikan Pancasila', 'Bahasa Indonesia', 'Matematika', 'Ilmu Pengetahuan Alam',
  'Ilmu Pengetahuan Sosial', 'Bahasa Inggris', 'Pendidikan Jasmani, Olahraga, dan Kesehatan', 'Informatika', 'Seni, Budaya, dan Prakarya', 'Bahasa Mandarin'];
const ING = 'Bahasa Inggris', IPA = 'Ilmu Pengetahuan Alam', IPS = 'Ilmu Pengetahuan Sosial', BI = 'Bahasa Indonesia';
const nilai = [];
for (const s of siswa.filter(s => s.kelas === 'VII A')) {
  for (const mapel of WAJIB) {
    if (mapel === BI && s.nis === '704') continue; // tidak ada baris sama sekali
    let n = 80;
    if (mapel === ING && ['701', '703'].includes(s.nis)) n = 0;
    if (mapel === IPS && ['702'].includes(s.nis)) n = 0;
    nilai.push(nilaiBaris(s.nis, mapel, n));
  }
}
nilai.push(nilaiBaris('711', 'Matematika', 85)); // VII B: hanya satu nilai
const server = buatServer({ users, siswa, nilai });
const st = pemeriksa();
const { check } = st;

// 1. Admin
{
  const d = await perangkat(html, server, 'ADMIN');
  await masuk(d, 'jauhari.saputra');
  check(!!d.doc.getElementById('nav-nilai-belum-diisi'), 'Menu Nilai Belum Diisi & Pengingat ada di sidebar admin');
  const urut = [...d.doc.querySelectorAll('#sidebar-menu .nav-btn')].map(b => b.id.replace('nav-', ''));
  check(urut.indexOf('nilai-belum-diisi') === urut.indexOf('progres-rapor') + 1 && urut.indexOf('cetak-rapor') === urut.indexOf('nilai-belum-diisi') + 1,
    `Urutan menu: progres, nilai belum diisi, cetak rapor (${urut.join(', ')})`);
  d.ev(`kelasPengingat = 'VII A'; navigate('nilai-belum-diisi')`);
  const baris = d.ev(`dataNilaiBelumDiisi(['VII A']).map(b => ({ mapel: b.mapel, nis: b.kosong.map(s => s.nis).sort(), total: b.total, guru: b.pengampu?.nama || null, kandidat: b.kandidat.map(g => g.nama) }))`);
  const cari = m => baris.find(b => b.mapel === m);
  check(baris.length === 3, `VII A: tepat 3 kelas-mapel belum lengkap (${baris.map(b => b.mapel).join(' | ')})`);
  check(JSON.stringify(cari(ING)?.nis) === '["701","703"]' && cari(ING)?.total === 4, 'Bahasa Inggris: 2 siswa bernilai 0 dari 4');
  check(JSON.stringify(cari(BI)?.nis) === '["704"]', 'Bahasa Indonesia: DEDE (tidak ada baris nilai)');
  check(cari(ING)?.guru === 'Along, S.Pd', `Pengampu Bahasa Inggris dari Ampu: ${cari(ING)?.guru}`);
  check(cari(IPS)?.guru === 'Reweni, S.Pd', `Ampu khusus rombel ("IPA & IPS (VII A)") didahulukan dari "IPS kelas VII": ${cari(IPS)?.guru}`);
  check(cari(BI)?.guru === null && cari(BI)?.kandidat.length === 0, 'Bahasa Indonesia tanpa pengampu: belum ditemukan');
  check(!baris.some(b => b.mapel === 'Koding dan Kecerdasan Artifisial' || b.mapel === 'Bimbingan dan Konseling'),
    'Koding (pilihan) dan BK tanpa nilai dan guru tidak dihitung');

  const doc = d.doc;
  const teks = doc.getElementById('main-content').textContent.replace(/\s+/g, ' ');
  check(teks.includes('ANDI') && teks.includes('DEDE') && !teks.includes('FIFI'), 'Tabel menampilkan nama siswa yang belum diisi di kelas terpilih');
  const kartu = [...doc.querySelectorAll('[data-pengingat-guru]')];
  check(kartu.length === 3, `Kartu pesan per guru: Along, Reweni, pengampu belum ditemukan (${kartu.length})`);
  const iAlong = d.ev(`kelompokPengingat(dataNilaiBelumDiisi(['VII A'])).findIndex(k => k.nama === 'Along, S.Pd')`);
  const pesan = d.ev(`pesanPengingat[${iAlong}]`);
  check(/Bapak\/Ibu Along, S\.Pd,/.test(pesan) && pesan.includes('*VII A - Bahasa Inggris*: 2 siswa belum ada nilai') &&
    pesan.includes('1. ANDI') && pesan.includes('2. CICI') && !pesan.includes('DEDE'), 'Pesan untuk Along berisi kelas, mapel, daftar siswa, tanpa mapel guru lain');
  check(pesan.includes('e-Rapor SMP') && pesan.includes('menu Nilai Akademik & TP') && /Salam,\nJauhari Saputra/.test(pesan), 'Pesan menyebut e-Rapor SMP, langkah mengisi, dan nama pengirim');
  const btn = kartu[iAlong].querySelector('button');
  btn.click(); await sleep(20);
  check(d.win.__salin.at(-1) === pesan && btn.textContent === 'Tersalin', 'Tombol Salin menyalin pesan dan berubah jadi Tersalin');
  const wa = kartu[iAlong].querySelector('a');
  check(wa && wa.href.startsWith('https://wa.me/?text=') && decodeURIComponent(wa.href.split('text=')[1]) === pesan, 'Tautan Buka WhatsApp tanpa nomor, berisi pesan');
  check(!server.kiriman.some(k => /wa\.me|whatsapp/i.test(JSON.stringify(k))), 'Pesan tidak dikirim ke server');

  // Pilih pengampu manual (tersimpan di perangkat ini) untuk Bahasa Indonesia
  d.ev(`(() => { const sel = [...document.querySelectorAll('select[data-mapel]')].find(s => s.dataset.mapel === 'Bahasa Indonesia'); sel.value = 'fajar sharon ginting'; pilihPengampuPengingat(sel); })()`);
  await sleep(50);
  const bi = d.ev(`dataNilaiBelumDiisi(['VII A']).find(b => b.mapel === 'Bahasa Indonesia')`);
  check(bi?.pengampu?.nama === 'Fajar Sharon Ginting, S.Pd' && (bi.dipilihManual || bi.ditetapkan), 'Pengampu Bahasa Indonesia dapat dipilih di tabel');
  check(d.ev(`kelompokPengingat(dataNilaiBelumDiisi(['VII A'])).some(k => k.nama === 'Fajar Sharon Ginting, S.Pd')`), 'Setelah dipilih, pesan untuk Fajar muncul');

  d.ev(`kelasPengingat = 'ALL'; navigate('nilai-belum-diisi')`);
  check(d.ev(`pesanPengingat.some(p => /VII B - Bahasa Indonesia\\*: semua siswa \\(2\\)/.test(p))`), 'Semua kelas: mapel kosong untuk semua siswa ditulis "semua siswa"');
  check(d.galat.length === 0, 'Tanpa galat skrip');
  d.close();
}

// 2. Wali kelas
{
  const d = await perangkat(html, server, 'WALAS');
  await masuk(d, 'hevan.artur');
  d.ev(`navigate('nilai-belum-diisi')`);
  const opsi = [...d.doc.querySelectorAll('#pilih-kelas-pengingat option')].map(o => o.value);
  check(JSON.stringify(opsi) === '["VII B"]', `Walas VII B hanya melihat kelasnya (${JSON.stringify(opsi)})`);
  check(JSON.stringify(d.ev(`[...new Set(dataNilaiBelumDiisi(getDaftarKelas()).map(b => b.kelas))]`)) === '["VII B"]', 'Data kelas lain tidak ikut');
  d.close();
}

// 3. Guru tidak punya menu
{
  const d = await perangkat(html, server, 'GURU');
  await masuk(d, 'along');
  check(!d.doc.getElementById('nav-nilai-belum-diisi'), 'Guru mapel tidak melihat menu ini');
  d.win.__alert.length = 0;
  d.ev(`navigate('nilai-belum-diisi')`);
  check(d.win.__alert.some(a => /ditolak/i.test(a)), 'Navigasi langsung oleh guru ditolak');
  d.close();
}

// 4. Kelas lengkap
{
  server.nilai = server.nilai.map(n => ({ ...n, nilai_akhir: 80 }));
  server.nilai.push(nilaiBaris('704', BI, 80));
  const d = await perangkat(html, server, 'LENGKAP');
  await masuk(d, 'noni');
  d.ev(`navigate('nilai-belum-diisi')`);
  check(!!d.doc.querySelector('[data-pengingat-lengkap]'), 'Kelas yang sudah lengkap: muncul keterangan semua nilai terisi');
  d.close();
}
console.log(st.ok ? '\nSEMUA LULUS' : '\nADA YANG GAGAL');
process.exit(st.ok ? 0 : 1);
