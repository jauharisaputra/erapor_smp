// Uji: data rapor per semester (port dari e-Rapor SMK PR #31).
// Baris lama (NIS tanpa penanda) = Semester Ganjil 2026/2027. Semester Genap tersimpan di tab Nilai/Walas
// yang sama dengan NIS "1386@2026/2027 Genap" (NIS ganda "1408#2@2026/2027 Genap"), dan TP guru di tab TP
// dengan teacher_key "guru@2026/2027 Genap". Server tiruan meniru Apps Script: upsert Nilai per nis+mapel,
// Walas per nis, saveTpScope mengganti baris dengan teacher_key+kelas+mapel yang sama.
// Jalankan: node tests/semester-terpisah.mjs [index.html]   (butuh jsdom)
import fs from 'node:fs';
import { JSDOM, VirtualConsole } from 'jsdom';
import { createHash } from 'node:crypto';
const html = fs.readFileSync(process.argv[2] || new URL('../index.html', import.meta.url), 'utf8');
const GANJIL = '2026/2027 Ganjil', GENAP = '2026/2027 Genap';
const MTK = 'Matematika';
const users = [
  { username: 'budi', password: 'x', nama: 'Budi, S.Pd.', role: 'guru', ampu: 'Matematika (VIII A)' },
  { username: 'noni', password: 'x', nama: 'Noni, S.Pd.', role: 'walas', ampu: 'Wali Kelas VIII A' },
  { username: 'jauhari.saputra', password: 'x', nama: 'Jauhari Saputra, S.Kom.', role: 'admin', ampu: '' },
];
const siswa = [
  { nis: '1386', nisn: '01', nama: 'ANDRE ARDIANSAH', kelas: 'VIII A', jk: 'L', agama: 'Buddha' },
  { nis: '1408#2', nisn: '02', nama: 'YOHAN', kelas: 'VIII A', jk: 'L', agama: 'Buddha' },
];
// Ganjil: nilai disimpan guru budi dengan pengaturan periode Ganjil, jadi deskripsi rapor disusun dari TP budi.
const idBudi = createHash('sha256').update('erapor-smp/budi').digest('hex');
const kompGanjil = JSON.stringify({ pengaturanGuru: { [idBudi + '/' + GANJIL]: { revisi: 1, disimpanPada: 1, config: { kkm: 75, jumlahTp: 2 } } } });
const db = {
  tp: [
    { id_tp: 'TP1', mapel: MTK, deskripsi_tp: 'bilangan bulat', teacher_key: 'budi', kelas: 'VIII A' },
    { id_tp: 'TP2', mapel: MTK, deskripsi_tp: 'aljabar dasar', teacher_key: 'budi', kelas: 'VIII A' },
  ],
  nilai: [
    { nis: '1386', mapel: MTK, nilai_akhir: 80, tp_tercapai: 'TP1', tp_bimbingan: 'TP2', deskripsi: 'desk andre ganjil', komponen_json: kompGanjil },
    { nis: '1408#2', mapel: MTK, nilai_akhir: 77, tp_tercapai: '', tp_bimbingan: '', deskripsi: 'desk yohan ganjil', komponen_json: '' },
  ],
  walas: [
    { nis: '1386', sakit: 2, izin: 1, alpa: 0, ekskul_nama: 'Pramuka', ekskul_ket: 'Baik', ekskul_json: '', pkl_mitra: '-', pkl_lokasi: '-', pkl_lama: '-', pkl_ket: '-', catatan: 'catatan ganjil andre', kenaikan: '' },
    { nis: '1408#2', sakit: 0, izin: 0, alpa: 3, ekskul_nama: 'Futsal', ekskul_ket: 'Baik', ekskul_json: '', pkl_mitra: '-', pkl_lokasi: '-', pkl_lama: '-', pkl_ket: '-', catatan: 'catatan ganjil yohan', kenaikan: '' },
  ],
  log: [], gagalGetAll: false
};
const HEADER_WALAS = ['nis', 'sakit', 'izin', 'alpa', 'ekskul_nama', 'ekskul_ket', 'ekskul_json', 'pkl_mitra', 'pkl_lokasi', 'pkl_lama', 'pkl_ket', 'catatan', 'kenaikan'];
function gas(body) {
  db.log.push(body);
  switch (body.action) {
    case 'login': { const u = users.find(u => u.username === body.username); return u ? { status: 'ok', user: u } : { status: 'error', message: 'x' }; }
    case 'getAll':
      if (db.gagalGetAll) throw new Error('offline');
      return { status: 'ok', data: { users, siswa, tpList: db.tp, nilai: db.nilai, walas: db.walas } };
    case 'saveNilai':
      body.items.forEach(it => {
        const row = { ...it, tp_tercapai: (it.tp_tercapai || []).join(','), tp_bimbingan: (it.tp_bimbingan || []).join(',') };
        const i = db.nilai.findIndex(n => String(n.nis) === String(it.nis) && n.mapel === it.mapel);
        if (i >= 0) db.nilai[i] = row; else db.nilai.push(row);
      });
      return { status: 'ok', message: 'ok' };
    case 'saveWalas':
      body.items.forEach(it => {
        const row = Object.fromEntries(HEADER_WALAS.map(h => [h, it[h]]));
        const i = db.walas.findIndex(w => String(w.nis) === String(it.nis));
        if (i >= 0) db.walas[i] = row; else db.walas.push(row);
      });
      return { status: 'ok', message: 'ok' };
    case 'saveTpScope': {
      // Seperti Apps Script asli: kolom kelas disimpan huruf besar, teacher_key huruf kecil
      // (terlihat di database: arsip semester tersimpan dengan kelas "2026/2027 GANJIL").
      const kelas = String(body.kelas || '').toUpperCase(), guru = String(body.teacher_key || '').toLowerCase();
      const sama = t => t.teacher_key === guru && t.kelas === kelas && t.mapel === body.mapel;
      db.tp = db.tp.filter(t => !sama(t)).concat(body.items.map((teks, i) => ({ id_tp: 'TP' + (i + 1), mapel: body.mapel, deskripsi_tp: teks, teacher_key: guru, kelas })));
      return { status: 'ok' };
    }
    default: return { status: 'error', message: 'aksi tidak dikenal ' + body.action };
  }
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function device(name, presetLocal) {
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => { if (!/Could not load|Not implemented: (navigation|HTMLCanvas)/.test(e.message)) console.log(`  [${name}] jsdomError`, e.message.slice(0, 200)); });
  const dom = new JSDOM(html.replace(/<script src="[^"]*"[^>]*><\/script>/g, ''), {
    url: 'https://app.test/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(win) {
      win.lucide = { createIcons() {} };
      win.structuredClone = structuredClone;
      // jsdom tanpa crypto.subtle: pakai WebCrypto Node agar id akun penilaian (SHA-256) sama seperti di browser.
      Object.defineProperty(win, 'crypto', { value: globalThis.crypto, configurable: true });
      win.TextEncoder = TextEncoder; win.Uint8Array = Uint8Array;
      win.alert = m => { if (!/Berhasil|ok/i.test(String(m))) console.log(`  [${name}] alert:`, String(m).slice(0, 140)); };
      win.confirm = () => true;
      win.scrollTo = () => {};
      win.fetch = async (url, opts = {}) => {
        const body = opts.method === 'POST' ? JSON.parse(opts.body) : { action: new URL(url).searchParams.get('action') };
        const hasil = structuredClone(gas(body));
        return { json: async () => hasil, ok: true };
      };
      if (presetLocal) presetLocal(win);
    }
  });
  const win = dom.window;
  for (let i = 0; i < 100 && win.eval('syncSedangJalan || gasValid === null'); i++) await sleep(20);
  return { win, ev: code => win.eval(code), close: () => win.close() };
}
async function login(d, u, sem = GANJIL) {
  const doc = d.win.document;
  doc.getElementById('login-semester').value = sem;
  doc.getElementById('login-user').value = u; doc.getElementById('login-pass').value = 'x';
  doc.getElementById('btn-login').click();
  for (let i = 0; i < 200 && (doc.getElementById('app-screen').classList.contains('hidden') || d.ev('syncSedangJalan')); i++) await sleep(25);
  await sleep(30);
  if (doc.getElementById('app-screen').classList.contains('hidden')) throw new Error('login gagal ' + u);
}
const htmlRapor = (d, nis) => d.ev(`(() => { const s = db.siswa.find(x => x.nis === ${JSON.stringify(nis)}); ensureSiswaDefaults(s); return buildSingleRaporHtml(s, false); })()`);
const nilaiMtk = (d, nis) => d.ev(`Number(db.siswa.find(x => x.nis === ${JSON.stringify(nis)}).nilaiMapel[${JSON.stringify(MTK)}]?.nilai) || 0`);
let ok = true; const check = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) ok = false; };
const salinGanjil = () => JSON.stringify([db.nilai.filter(n => !String(n.nis).includes('@')), db.walas.filter(w => !String(w.nis).includes('@')), db.tp.filter(t => !String(t.teacher_key).includes('@'))]);
const ganjilAwal = salinGanjil();

// 0. Fungsi penanda
{
  const d = await device('FUNGSI');
  const r = JSON.parse(d.ev(`JSON.stringify([
    pecahKunciSemester('1386'), pecahKunciSemester('1408#2@2026/2027 Genap'), pecahKunciSemester('guru@sekolah.id'),
    pecahKunciSemester('guru@sekolah.id@2027/2028 Ganjil'), tandaiSemester('1408#2', '2026/2027 Genap'), tandaiSemester('1386', '2026/2027 Ganjil'),
    tandaiSemester('1386@2026/2027 Genap', '2026/2027 Genap')])`));
  check(r[0].nis === '1386' && r[0].semester === GANJIL, 'NIS polos = Ganjil 2026/2027');
  check(r[1].nis === '1408#2' && r[1].semester === GENAP, 'NIS ganda "#2" + penanda: "#2" tetap, semester Genap');
  check(r[2].kunci === 'guru@sekolah.id' && r[2].semester === GANJIL, 'Username berisi @ tanpa semester tidak dianggap penanda');
  check(r[3].kunci === 'guru@sekolah.id' && r[3].semester === '2027/2028 Ganjil', 'Penanda semester diambil dari @ terakhir');
  check(r[4] === '1408#2@2026/2027 Genap' && r[5] === '1386' && r[6] === '1386@2026/2027 Genap', 'tandaiSemester: Ganjil polos, tidak menandai dua kali');
  d.close();
}

// 1. Ganjil (bawaan) tetap seperti sebelumnya
let raporAndreGanjil;
{
  const d = await device('GANJIL');
  await login(d, 'jauhari.saputra');
  const doc = d.win.document;
  check(doc.getElementById('login-semester').options[0].value === GANJIL && doc.getElementById('badge-semester').textContent === GANJIL, 'Login: Ganjil 2026/2027 tetap pilihan bawaan');
  check(doc.getElementById('banner-semester').classList.contains('hidden'), 'Ganjil: tidak ada pita peringatan semester');
  check(nilaiMtk(d, '1386') === 80 && nilaiMtk(d, '1408#2') === 77, 'Ganjil: nilai lama dimuat (80, 77)');
  raporAndreGanjil = htmlRapor(d, '1386');
  check(raporAndreGanjil.includes('bilangan bulat') && raporAndreGanjil.includes('aljabar dasar') && raporAndreGanjil.includes('catatan ganjil andre'), 'Ganjil: deskripsi dari TP Ganjil dan catatan wali kelas lama tercetak');
  check(htmlRapor(d, '1408#2').includes('desk yohan ganjil'), 'Ganjil: deskripsi tersimpan tercetak');
  check(d.ev(`db.tpList.filter(t => t.mapel === ${JSON.stringify(MTK)}).map(t => t.teks).join('|')`) === 'bilangan bulat|aljabar dasar', 'Ganjil: TP guru Ganjil dimuat');
  d.close();
}

// 2. Genap (guru): kosong, nilai + TP tersimpan terpisah, baris Ganjil tidak berubah
{
  const d = await device('GENAP-GURU');
  await login(d, 'budi', GENAP);
  const doc = d.win.document;
  check(doc.getElementById('badge-semester').textContent === GENAP, 'Genap: penanda semester di menu samping');
  check(!doc.getElementById('banner-semester').classList.contains('hidden') && /Semester Genap 2026\/2027/.test(doc.getElementById('banner-semester').textContent), 'Genap: pita kuning semester tampil');
  check(nilaiMtk(d, '1386') === 0 && nilaiMtk(d, '1408#2') === 0, 'Genap: nilai Ganjil tidak ikut tampil');
  check(d.ev(`db.tpList.length`) === 0, 'Genap: TP Ganjil tidak ikut tampil');
  d.ev(`selectedKelas = 'VIII A'; selectedMapel = ${JSON.stringify(MTK)}; navigate('input-nilai')`);
  d.ev(`tulisTpScope('budi', 'VIII A', ${JSON.stringify(MTK)}, ['statistika', 'peluang'])`);
  await sleep(50);
  const tpKirim = db.log.filter(b => b.action === 'saveTpScope').at(-1);
  check(tpKirim && tpKirim.teacher_key === 'budi@' + GENAP, `Genap: TP dikirim dengan teacher_key bertanda (${tpKirim?.teacher_key})`);
  d.ev(`(() => { const c = getPenilaianConfig('VIII A', ${JSON.stringify(MTK)}); Object.assign(c, { kkm: 75, jumlahTp: 2, belumDiatur: false });
    db.siswa.filter(s => s.kelas === 'VIII A').forEach((s, i) => { s.nilaiMapel[${JSON.stringify(MTK)}] = { nilai: 90 + i, tercapai: ['TP1', 'TP2'], perluBimbingan: [], deskripsi: 'desk genap ' + s.nis }; }); })()`);
  await d.ev(`simpanNilaiKeServer()`);
  await sleep(50);
  const kirim = db.log.filter(b => b.action === 'saveNilai').at(-1);
  console.log('  dikirim:', JSON.stringify(kirim?.items.map(i => [i.nis, i.nilai_akhir])));
  check(kirim && kirim.items.length === 2 && kirim.items.every(it => it.nis.endsWith('@' + GENAP)) && kirim.items.some(it => it.nis === '1408#2@' + GENAP), 'Genap: Simpan Nilai mengirim NIS bertanda semester (termasuk NIS ganda)');
  check(salinGanjil() === ganjilAwal, 'Genap: baris Nilai, Walas, dan TP Ganjil di Sheets tidak berubah');
  check(db.nilai.find(n => n.nis === '1386@' + GENAP)?.nilai_akhir === 90, 'Genap: baris baru Andre Genap = 90');
  const lokalGanjil = d.win.localStorage.getItem('erapor_smp_db_v1') || '';
  const lokalGenap = d.win.localStorage.getItem('erapor_smp_db_v1::' + GENAP) || '';
  check(!lokalGanjil.includes('desk genap') && !lokalGanjil.includes('statistika'), 'Genap: cadangan lokal Ganjil di browser tidak tersentuh');
  check(lokalGenap.includes('desk genap') && lokalGenap.includes('statistika'), 'Genap: cadangan lokal Genap disimpan di kunci sendiri');
  d.close();
}
{
  const d = await device('GENAP-WALAS');
  await login(d, 'noni', GENAP);
  d.ev(`selectedKelas = 'VIII A'`);
  const awal = d.ev(`JSON.stringify(db.siswa.map(s => [s.absensi.sakit, s.absensi.alpa, s.catatanWalas]))`);
  check(!awal.includes('ganjil') && JSON.parse(awal).every(([s, a]) => s === 0 && a === 0), `Genap: absensi dan catatan Ganjil tidak ikut tampil (${awal})`);
  check(nilaiMtk(d, '1408#2') === 91, 'Genap: nilai Genap NIS ganda dimuat kembali (91)');
  d.ev(`db.siswa.forEach(s => { s.absensi = { sakit: 1, izin: 0, alpa: 0 }; s.catatanWalas = 'catatan genap ' + s.nis; s.kenaikan = 'Naik ke kelas IX'; })`);
  await d.ev(`simpanWalasKeServer()`);
  await sleep(50);
  const kirim = db.log.filter(b => b.action === 'saveWalas').at(-1);
  check(kirim && kirim.items.every(it => it.nis.endsWith('@' + GENAP)), `Genap: Simpan Data Wali Kelas mengirim NIS bertanda (${kirim?.items.map(i => i.nis)})`);
  check(salinGanjil() === ganjilAwal, 'Genap walas: baris Ganjil tetap utuh');
  const h = htmlRapor(d, '1386');
  check(h.includes('catatan genap 1386') && h.includes('Naik ke kelas IX') && h.includes('statistika'), 'Genap: rapor memuat catatan, kenaikan kelas, dan deskripsi TP Genap');
  d.close();
}

// 3. Kembali ke Ganjil: rapor sama persis seperti sebelum ada data Genap
{
  const d = await device('GANJIL-LAGI');
  await login(d, 'jauhari.saputra');
  check(nilaiMtk(d, '1386') === 80, 'Ganjil lagi: nilai Andre tetap 80');
  check(htmlRapor(d, '1386') === raporAndreGanjil, 'Ganjil lagi: HTML rapor Andre sama persis dengan sebelum ada data Genap');
  check(!htmlRapor(d, '1408#2').includes('genap'), 'Ganjil lagi: catatan/nilai Genap tidak ikut tercetak');
  d.ev(`gantiSemester()`);
  const doc = d.win.document;
  check(!doc.getElementById('login-screen').classList.contains('hidden') && doc.getElementById('login-semester').value === GENAP && doc.getElementById('login-user').value === 'jauhari.saputra', 'Tombol Ganti: kembali ke login dengan Genap terpilih');
  await login(d, 'jauhari.saputra', GENAP);
  check(nilaiMtk(d, '1386') === 90 && d.ev(`db.siswa[0].catatanWalas`) === 'catatan genap 1386', 'Setelah Ganti ke Genap: nilai dan catatan Genap dimuat');
  // Ganti ke Ganjil saat Sheets gagal dimuat: data Genap tidak boleh terbawa
  d.ev(`gantiSemester()`);
  db.gagalGetAll = true;
  const jumlahLog = db.log.length;
  await login(d, 'jauhari.saputra', GANJIL);
  const sisa = d.ev(`JSON.stringify(db.siswa.map(s => [Number(s.nilaiMapel[${JSON.stringify(MTK)}]?.nilai) || 0, s.catatanWalas]))`);
  check(!sisa.includes('genap') && !sisa.includes('90'), `Sheets gagal dimuat saat ganti semester: data Genap tidak terbawa (${sisa})`);
  check(!db.log.slice(jumlahLog).some(b => b.action && b.action.startsWith('save')), 'Sheets gagal: tidak ada penyimpanan apa pun ke Sheets');
  db.gagalGetAll = false;
  d.close();
}

// 4. Cadangan lokal Ganjil di browser tidak dimigrasikan ke Genap
{
  const nilaiLokal = { siswa: { '1386': { nilaiMapel: { 'Bahasa Indonesia': { nilai: 66, tercapai: [], perluBimbingan: [], deskripsi: 'lokal ganjil' } }, absensi: { sakit: 5, izin: 0, alpa: 0 }, ekskul: [], catatanWalas: 'lokal ganjil', kenaikan: '' } }, tpList: [{ id: 'TP1', mapel: 'IPA', teks: 'tp lokal ganjil', teacherKey: 'budi', kelas: 'VIII A' }], users };
  const d = await device('MIGRASI', win => win.localStorage.setItem('erapor_smp_db_v1', JSON.stringify({ v: 1, ...nilaiLokal })));
  // Halaman dibuka (Ganjil) sudah memigrasikan cadangan lokal Ganjil ke baris Ganjil — perilaku lama.
  const sebelum = db.log.length;
  await login(d, 'budi', GENAP);
  await sleep(50);
  const kirim = db.log.slice(sebelum).filter(b => b.action && b.action.startsWith('save'));
  check(!kirim.some(b => JSON.stringify(b).includes('lokal ganjil')), `Genap: cadangan lokal Ganjil tidak dikirim sebagai data Genap (${kirim.map(b => b.action)})`);
  check(!db.nilai.some(n => String(n.nis).includes('@') && n.deskripsi === 'lokal ganjil') && !db.tp.some(t => String(t.teacher_key).includes('@') && t.deskripsi_tp === 'tp lokal ganjil'), 'Genap: Sheets tidak berisi baris Genap dari data Ganjil');
  d.close();
}
console.log(ok ? 'SEMUA LULUS' : 'ADA YANG GAGAL');
process.exit(ok ? 0 : 1);
