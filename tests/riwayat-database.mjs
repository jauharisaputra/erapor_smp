// Uji: menu Riwayat & Unduh Database per semester (port dari e-Rapor SMK PR #32).
// - Wali kelas hanya mengunduh siswa kelas binaannya (tanpa akun guru dan daftar semua TP).
// - Admin mengunduh seluruh database tanpa password akun.
// - Arsip daftar kelas semester tersimpan sebagai baris khusus tab TP (saveTpScope, teacher_key "__erapor__")
//   dan tetap dipakai setelah data siswa berganti.
// Jalankan: node tests/riwayat-database.mjs [index.html]   (butuh jsdom dan xlsx)
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { JSDOM, VirtualConsole } from 'jsdom';
const require = createRequire(import.meta.url);
const XLSX = require('xlsx');
const html = fs.readFileSync(process.argv[2] || new URL('../index.html', import.meta.url), 'utf8');
const GANJIL = '2026/2027 Ganjil', GENAP = '2026/2027 Genap';
const MTK = 'Matematika', IPA = 'Ilmu Pengetahuan Alam';
const ARSIP = '__erapor_arsip_semester_v1__';
const users = [
  { username: 'jauhari.saputra', password: 'rahasia-admin', nama: 'Jauhari Saputra, S.Kom.', role: 'admin', ampu: '' },
  { username: 'noni', password: 'rahasia-noni', nama: 'Noni, S.Pd.', role: 'walas', ampu: 'Wali Kelas VII A | Matematika (VII A)' },
  { username: 'sari', password: 'rahasia-sari', nama: 'Sari, S.Pd.', role: 'walas', ampu: 'Wali Kelas VIII B' },
  { username: 'budi', password: 'rahasia-budi', nama: 'Budi, S.Pd.', role: 'guru', ampu: 'Matematika (VII A)' },
];
let siswa = [
  { nis: '1434', nisn: '111', nama: 'BUN FRANSISCA', kelas: 'VII A' },
  { nis: '1408', nisn: '222', nama: 'JULIUS MARVIN', kelas: 'VII A' },
  { nis: '1409', nisn: '333', nama: 'BUDI', kelas: 'VIII B' },
];
const kompBudi = JSON.stringify({ pengaturanGuru: { ['abc/' + GANJIL]: { revisi: 1, disimpanPada: 5, config: { kkm: 72 } } } });
const db = {
  tp: [
    { id_tp: 'TP1', mapel: MTK, deskripsi_tp: 'bilangan bulat', teacher_key: 'budi', kelas: 'VII A' },
    { id_tp: 'TP2', mapel: MTK, deskripsi_tp: 'aljabar', teacher_key: 'budi', kelas: 'VII A' },
    { id_tp: 'TP1', mapel: IPA, deskripsi_tp: 'zat dan wujudnya', teacher_key: 'sari', kelas: 'VIII B' },
    { id_tp: 'TP1', mapel: MTK, deskripsi_tp: 'statistika genap', teacher_key: 'budi@' + GENAP, kelas: 'VII A' },
    { id_tp: 'TP1', mapel: '__erapor_ttd_kepsek_v1__', deskripsi_tp: '0/1|"x"', teacher_key: '__erapor__', kelas: '' },
    // Arsip palsu dari akun bukan admin harus diabaikan.
    { id_tp: 'TP1', mapel: ARSIP, deskripsi_tp: '0/1|' + JSON.stringify({ v: 1, semester: GENAP, oleh: 'noni', waktu: '2026-12-01T00:00:00Z', siswa: [['1409', '', 'BUDI', 'VII A']] }), teacher_key: '__erapor__', kelas: GENAP },
  ],
  nilai: [
    { nis: '1434', mapel: MTK, nilai_akhir: 80, tp_tercapai: 'TP1', tp_bimbingan: '', deskripsi: 'desk bun ganjil', komponen_json: kompBudi },
    { nis: '1408', mapel: MTK, nilai_akhir: 70, tp_tercapai: 'TP1', tp_bimbingan: 'TP2', deskripsi: 'desk julius ganjil', komponen_json: '' },
    { nis: '1409', mapel: IPA, nilai_akhir: 88, tp_tercapai: 'TP1', tp_bimbingan: '', deskripsi: 'desk budi ganjil', komponen_json: '' },
    { nis: '1434@' + GENAP, mapel: MTK, nilai_akhir: 91, tp_tercapai: 'TP1', tp_bimbingan: '', deskripsi: 'desk bun genap', komponen_json: '' },
    { nis: '1409@' + GENAP, mapel: IPA, nilai_akhir: 77, tp_tercapai: 'TP1', tp_bimbingan: '', deskripsi: 'desk budi genap', komponen_json: '' },
  ],
  walas: [
    { nis: '1434', sakit: 2, izin: 1, alpa: 0, ekskul_nama: 'Pramuka', ekskul_ket: 'Baik', ekskul_json: '', catatan: 'catatan ganjil bun', kenaikan: '' },
    { nis: '1409', sakit: 0, izin: 0, alpa: 1, ekskul_nama: 'Futsal', ekskul_ket: 'Baik', ekskul_json: '', catatan: 'catatan ganjil budi', kenaikan: '' },
    { nis: '1408@' + GENAP, sakit: 4, izin: 0, alpa: 0, ekskul_nama: 'Futsal', ekskul_ket: 'A', ekskul_json: '', catatan: 'catatan genap julius', kenaikan: 'Naik ke kelas VIII' },
  ],
  log: []
};
function gas(body) {
  db.log.push(body);
  switch (body.action) {
    case 'login': { const u = users.find(u => u.username === body.username); return u ? { status: 'ok', user: { ...u, password: undefined } } : { status: 'error', message: 'x' }; }
    case 'getAll': return { status: 'ok', data: { users, siswa, tpList: db.tp, nilai: db.nilai, walas: db.walas } };
    case 'saveTpScope': {
      // Seperti Apps Script asli: kolom kelas disimpan huruf besar, teacher_key huruf kecil
      // (terlihat di database: arsip semester tersimpan dengan kelas "2026/2027 GANJIL").
      const kelas = String(body.kelas || '').toUpperCase(), guru = String(body.teacher_key || '').toLowerCase();
      const sama = t => t.teacher_key === guru && t.kelas === kelas && t.mapel === body.mapel;
      db.tp = db.tp.filter(t => !sama(t)).concat(body.items.map((teks, i) => ({ id_tp: 'TP' + (i + 1), mapel: body.mapel, deskripsi_tp: teks, teacher_key: guru, kelas })));
      return { status: 'ok' };
    }
    case 'saveNilai': case 'saveWalas': throw new Error('Menu riwayat tidak boleh menyimpan nilai');
    default: return { status: 'error', message: 'aksi tidak dikenal ' + body.action };
  }
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const unduhan = [];
async function device(name) {
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => { if (!/Could not load|Not implemented: (navigation|HTMLCanvas)/.test(e.message)) console.log(`  [${name}] jsdomError`, e.message.slice(0, 200)); });
  const dom = new JSDOM(html.replace(/<script src="[^"]*"[^>]*><\/script>/g, ''), {
    url: 'https://app.test/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(win) {
      win.lucide = { createIcons() {} };
      win.structuredClone = structuredClone;
      win.alert = m => console.log(`  [${name}] alert:`, String(m).slice(0, 140));
      win.confirm = () => true;
      win.scrollTo = () => {};
      win.XLSX = { ...XLSX, writeFile: (wb, nama) => unduhan.push({ nama, wb: XLSX.read(XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })) }) };
      win.fetch = async (url, opts = {}) => {
        const body = opts.method === 'POST' ? JSON.parse(opts.body) : { action: new URL(url).searchParams.get('action') };
        const hasil = structuredClone(gas(body));
        return { json: async () => hasil, ok: true };
      };
    }
  });
  const win = dom.window;
  for (let i = 0; i < 100 && win.eval('syncSedangJalan || gasValid === null'); i++) await sleep(20);
  return { win, doc: win.document, ev: code => win.eval(code), close: () => win.close() };
}
async function login(d, u, sem = GANJIL) {
  d.doc.getElementById('login-semester').value = sem;
  d.doc.getElementById('login-user').value = u; d.doc.getElementById('login-pass').value = 'x';
  d.doc.getElementById('btn-login').click();
  for (let i = 0; i < 200 && (d.doc.getElementById('app-screen').classList.contains('hidden') || d.ev('syncSedangJalan')); i++) await sleep(25);
  await sleep(30);
  if (d.doc.getElementById('app-screen').classList.contains('hidden')) throw new Error('login gagal ' + u);
}
async function bukaRiwayat(d) {
  d.ev(`navigate('riwayat-database')`);
  for (let i = 0; i < 100 && !d.doc.querySelector('#tabel-riwayat-semester button'); i++) await sleep(30);
}
async function unduh(d, sem) {
  const n = unduhan.length;
  await d.ev(`unduhDatabaseSemester(${JSON.stringify(sem)})`);
  for (let i = 0; i < 100 && unduhan.length === n; i++) await sleep(20);
  return unduhan.at(-1);
}
const lembar = (f, nama) => f.wb.Sheets[nama] ? XLSX.utils.sheet_to_json(f.wb.Sheets[nama], { defval: '' }) : null;
const semuaTeks = f => JSON.stringify(Object.values(f.wb.Sheets).map(ws => XLSX.utils.sheet_to_csv(ws)));
let ok = true; const check = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) ok = false; };

// 1. Pilihan semester login bertambah sendiri tiap tahun ajaran
{
  const d = await device('LOGIN');
  check(JSON.stringify(d.ev(`daftarSemesterLogin(new Date(2026, 11, 20))`)) === JSON.stringify([GANJIL, GENAP]), 'Login Des 2026: pilihan Ganjil dan Genap 2026/2027');
  check(JSON.stringify(d.ev(`daftarSemesterLogin(new Date(2027, 6, 1))`)) === JSON.stringify([GANJIL, GENAP, '2027/2028 Ganjil', '2027/2028 Genap']), 'Login Juli 2027: muncul 2027/2028 Ganjil dan Genap');
  const opsi = [...d.doc.getElementById('login-semester').options].map(o => o.value);
  check(opsi[0] === GANJIL && d.doc.getElementById('login-semester').value === GANJIL && new Set(opsi).size === opsi.length, `Login: Ganjil 2026/2027 tetap bawaan, tanpa pilihan ganda (${opsi})`);
  d.close();
}

// 2. Guru mapel tidak punya menu ini
{
  const d = await device('GURU');
  await login(d, 'budi');
  check(!d.doc.getElementById('nav-riwayat-database'), 'Guru mapel: menu Riwayat & Unduh Database tidak tampil');
  d.ev(`navigate('riwayat-database')`);
  check(!d.doc.getElementById('tabel-riwayat-semester'), 'Guru mapel: halaman riwayat tidak bisa dibuka');
  d.close();
}

// 3. Admin: tabel semester, unduh Ganjil seluruh database tanpa password
{
  const d = await device('ADMIN');
  await login(d, 'jauhari.saputra');
  const menu = [...d.doc.querySelectorAll('#sidebar-menu button')].map(b => b.id.replace('nav-', ''));
  check(menu.indexOf('riwayat-database') === menu.indexOf('cetak-rapor') + 1, `Admin: menu Riwayat tepat setelah Cetak Rapor (${menu})`);
  await bukaRiwayat(d);
  const baris = [...d.doc.querySelectorAll('#tabel-riwayat-semester tbody tr')].map(tr => tr.textContent.replace(/\s+/g, ' ').trim());
  console.log('  tabel:', JSON.stringify(baris));
  check(baris.length === 2 && /Ganjil 2026\/2027.*3 siswa, 3 nilai.*2 siswa.*Belum ada/.test(baris[0]) && /Genap 2026\/2027.*2 siswa, 2 nilai.*1 siswa.*Belum ada/.test(baris[1]), 'Admin: tabel Ganjil dan Genap dengan jumlah nilai benar; arsip palsu wali kelas diabaikan');
  const nSimpan = db.log.filter(b => b.action === 'saveTpScope').length;
  const f = await unduh(d, GANJIL);
  check(/^Database_eRapor_SMP_2026-2027_Ganjil_Seluruh_\d{4}-\d{2}-\d{2}\.xlsx$/.test(f.nama), `Admin: nama file (${f.nama})`);
  check(JSON.stringify(f.wb.SheetNames) === JSON.stringify(['Info', 'Siswa', 'Leger', 'Nilai', 'Absensi Ekskul Kenaikan', 'TP dan KKM', 'Semua TP', 'Akun Guru']), `Admin: lembar lengkap (${f.wb.SheetNames})`);
  const akun = lembar(f, 'Akun Guru');
  check(akun.length === 4 && !Object.keys(akun[0]).some(k => /password/i.test(k)) && !/rahasia-/.test(semuaTeks(f)), 'Admin: akun guru ikut tanpa kolom dan isi password');
  const nilai = lembar(f, 'Nilai');
  check(nilai.length === 3 && nilai.every(n => !String(n.NIS).includes('@')) && nilai.some(n => n.Deskripsi === 'desk budi ganjil' && n.Kelas === 'VIII B'), 'Admin Ganjil: 3 nilai Ganjil, NIS tanpa penanda');
  check(!/desk \w+ genap|catatan genap|statistika genap/.test(JSON.stringify([nilai, lembar(f, 'Absensi Ekskul Kenaikan'), lembar(f, 'TP dan KKM')])), 'Admin Ganjil: tanpa data Genap di lembar per semester');
  const bun = lembar(f, 'Leger').find(r => String(r.NIS) === '1434');
  check(lembar(f, 'Leger').length === 3 && bun[MTK] === 80 && bun['Rata-rata'] === 80, `Admin Ganjil: leger per mapel (${JSON.stringify(bun)})`);
  const walas = lembar(f, 'Absensi Ekskul Kenaikan');
  check(walas.length === 2 && walas.find(w => String(w.NIS) === '1434').Ekstrakurikuler === 'Pramuka - Baik' && 'Kenaikan Kelas' in walas[0] && !Object.keys(walas[0]).some(k => /PKL/.test(k)), 'Admin Ganjil: absensi, ekskul, dan kolom kenaikan (tanpa PKL)');
  const atur = lembar(f, 'TP dan KKM');
  const mtk = atur.find(a => a.Mapel === MTK);
  check(atur.length === 2 && mtk.Guru === 'Budi, S.Pd.' && mtk.KKM === 72 && /TP1: bilangan bulat\nTP2: aljabar/.test(mtk['Tujuan Pembelajaran']), `Admin Ganjil: TP dan KKM guru semester itu (${JSON.stringify(mtk)})`);
  const tpSemua = lembar(f, 'Semua TP');
  check(tpSemua.length === 4 && tpSemua.some(t => t.Semester === GENAP && t.Guru === 'budi') && !tpSemua.some(t => /__erapor/.test(t.Mapel)), 'Admin: Semua TP berkolom semester, tanpa baris khusus aplikasi');
  check(lembar(f, 'Siswa').find(s => String(s.NIS) === '1409').Kelas === 'VIII B', 'Siswa: kelas menurut data siswa sekarang');
  check(db.log.filter(b => b.action === 'saveTpScope').length === nSimpan && !db.log.some(b => ['saveNilai', 'saveWalas'].includes(b.action)), 'Unduh tidak menulis apa pun ke Sheets');

  // 4. Simpan arsip daftar kelas Ganjil (baris khusus, kunci = semester)
  d.ev(`simpanArsipSemesterAktif()`);
  for (let i = 0; i < 100 && !/tersimpan di database|BELUM/.test(d.doc.getElementById('riwayat-status')?.textContent || ''); i++) await sleep(30);
  const status = d.doc.getElementById('riwayat-status')?.textContent || '';
  const kirim = db.log.filter(b => b.action === 'saveTpScope' && b.mapel === ARSIP);
  check(/tersimpan di database \(3 siswa\)/.test(status) && kirim.length === 1 && kirim[0].teacher_key === '__erapor__' && kirim[0].kelas === GANJIL, `Simpan arsip: baris khusus __erapor__ kunci ${kirim[0]?.kelas}, status "${status}"`);
  const isi = JSON.parse(kirim[0].items.map(t => t.replace(/^\d+\/\d+\|/, '')).join(''));
  check(isi.semester === GANJIL && isi.oleh === 'jauhari.saputra' && isi.siswa.length === 3, 'Simpan arsip: semester, admin, dan 3 siswa tercatat');
  check(/Ganjil 2026\/2027.*Tersimpan/.test(d.doc.querySelector('#tabel-riwayat-semester tbody tr').textContent.replace(/\s+/g, ' ')), 'Tabel: arsip Ganjil tertulis Tersimpan');
  check(!d.ev(`db.tpList.some(t => String(t.mapel).startsWith('__erapor_'))`), 'Arsip tidak masuk daftar TP guru');
  d.close();
}

// 5. Tahun ajaran baru: data siswa berganti, arsip Ganjil tetap memakai kelas lama
siswa = [
  { nis: '1434', nisn: '111', nama: 'BUN FRANSISCA', kelas: 'VIII A' },
  { nis: '1408', nisn: '222', nama: 'JULIUS MARVIN', kelas: 'VIII A' },
  { nis: '1600', nisn: '444', nama: 'SISWA BARU', kelas: 'VII A' },
];
{
  const d = await device('ADMIN-THN-BARU');
  await login(d, 'jauhari.saputra', GENAP);
  await bukaRiwayat(d);
  const f = await unduh(d, GANJIL);
  const s = lembar(f, 'Siswa');
  check(s.length === 3 && s.find(x => String(x.NIS) === '1434').Kelas === 'VII A' && !s.some(x => String(x.NIS) === '1600'), 'Setelah siswa berganti: unduhan Ganjil memakai kelas dari arsip, siswa baru tidak ikut');
  check(lembar(f, 'Info').some(r => Object.values(r).some(v => /Arsip semester/.test(String(v)))), 'Info: sumber daftar kelas = arsip semester');
  d.close();
}

// 6. Wali kelas VII A: hanya siswa kelas binaannya, semua semester
siswa = [
  { nis: '1434', nisn: '111', nama: 'BUN FRANSISCA', kelas: 'VII A' },
  { nis: '1408', nisn: '222', nama: 'JULIUS MARVIN', kelas: 'VII A' },
  { nis: '1409', nisn: '333', nama: 'BUDI', kelas: 'VIII B' },
];
{
  const d = await device('WALAS');
  await login(d, 'noni', GENAP);
  await bukaRiwayat(d);
  check(/Kelas VII A/.test(d.doc.getElementById('main-content').textContent), 'Wali kelas: cakupan tertulis Kelas VII A');
  const f = await unduh(d, 'SEMUA');
  check(/^Database_eRapor_SMP_Semua_Semester_VII_A_/.test(f.nama), `Wali kelas: nama file (${f.nama})`);
  check(!f.wb.SheetNames.includes('Akun Guru') && !f.wb.SheetNames.includes('Semua TP'), 'Wali kelas: tanpa lembar Akun Guru dan Semua TP');
  const teks = semuaTeks(f);
  check(!teks.includes('1409') && !teks.includes('BUDI,') && !teks.includes('rahasia-') && !teks.includes(IPA) && !teks.includes('zat dan'), 'Wali kelas: tidak ada data kelas lain atau password');
  const nilai = lembar(f, 'Nilai');
  check(nilai.length === 3 && nilai.some(n => n.Semester === GENAP && n['Nilai Akhir'] === 91) && nilai.some(n => n.Semester === GANJIL && n['Nilai Akhir'] === 80), 'Wali kelas semua semester: nilai Ganjil dan Genap dengan kolom Semester');
  const walas = lembar(f, 'Absensi Ekskul Kenaikan');
  check(walas.length === 2 && walas.some(w => w.Semester === GENAP && w['Catatan Wali Kelas'] === 'catatan genap julius' && w['Kenaikan Kelas'] === 'Naik ke kelas VIII'), 'Wali kelas: data wali kelas tiap semester ikut, dengan kenaikan kelas');
  const atur = lembar(f, 'TP dan KKM');
  check(atur.length === 2 && atur.some(a => a.Semester === GENAP && /statistika genap/.test(a['Tujuan Pembelajaran'])), 'Wali kelas: TP kelasnya per semester');
  const nArsip = db.log.filter(b => b.action === 'saveTpScope' && b.mapel === ARSIP).length;
  d.ev(`simpanArsipSemesterAktif()`);
  await sleep(100);
  check(db.log.filter(b => b.action === 'saveTpScope' && b.mapel === ARSIP).length === nArsip, 'Wali kelas tidak bisa menyimpan arsip semester');
  check(!d.doc.getElementById('main-content').textContent.includes('Simpan Arsip Daftar Kelas'), 'Wali kelas: kotak Simpan Arsip tidak tampil');
  d.ev(`logout()`);
  check(d.ev(`riwayatData`) === null, 'Keluar: data riwayat dihapus dari memori');
  d.close();
}

// 7. Arsip besar dipecah ke beberapa baris (helper baris khusus) dan dibaca utuh; arsip tidak lengkap diabaikan
{
  const d = await device('ARSIP-BESAR');
  d.ev(`currentUser = { username: 'jauhari.saputra', loginUsername: 'jauhari.saputra', role: 'admin', semester: '2026/2027 Ganjil' }`);
  await d.ev(`simpanBarisKhusus(MAPEL_ARSIP_SEMESTER, '2027/2028 Ganjil', dataArsipSemester('2027/2028 Ganjil',
    Array.from({ length: 900 }, (_, i) => ({ nis: String(5000 + i), nisn: '00' + i, nama: 'SISWA NOMOR ' + i + ' DENGAN NAMA YANG PANJANG SEKALI', kelas: 'VII A' })),
    'jauhari.saputra', '2027-07-20T00:00:00Z'))`);
  const baris = db.tp.filter(t => t.mapel === ARSIP && t.kelas === '2027/2028 GANJIL');
  const r = d.ev(`(() => { const b = ${JSON.stringify(baris)}; const u = [{ username: 'jauhari.saputra', role: 'admin' }];
    const utuh = bacaArsipSemester(b, u).get('2027/2028 Ganjil'); const kurang = bacaArsipSemester(b.slice(1), u).get('2027/2028 Ganjil');
    return { jumlah: utuh?.siswa.length, akhir: utuh?.siswa.at(-1).nis, kurang: !!kurang }; })()`);
  check(baris.length >= 2 && Math.max(...baris.map(b => b.deskripsi_tp.length)) <= 45000 && r.jumlah === 900 && r.akhir === '5899' && !r.kurang, `Arsip 900 siswa: ${baris.length} baris, terbaca ${r.jumlah}, bagian hilang diabaikan`);
  d.close();
}
console.log(ok ? 'SEMUA LULUS' : 'ADA YANG GAGAL');
process.exit(ok ? 0 : 1);
