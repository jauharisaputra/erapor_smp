// Uji: panduan di dalam aplikasi (kartu arahan + sorotan tombol) untuk guru, wali kelas, dan admin e-Rapor SMP.
// - Mengisi nilai -> "Jangan lupa klik Simpan Nilai" dan tombol Simpan Nilai & Pengaturan disorot.
// - Pindah menu sebelum menyimpan -> pengingat dengan tombol "Kembali & Simpan".
// - Simpan berhasil -> pengingat hilang; gagal -> kartu "belum berhasil".
// - KKM/TP masih 0 -> diarahkan ke Atur KKM. Cetak Rapor -> Muat Ulang Nilai disorot.
// - Panduan bisa dimatikan / disembunyikan per arahan dan tidak pernah mengirim apa pun ke Apps Script.
// Jalankan: npm install jsdom@26 lalu node tests/panduan-dalam-aplikasi.mjs index.html
import fs from 'node:fs';
import { createHash } from 'node:crypto';
const html = fs.readFileSync(process.argv[2] || new URL('../index.html', import.meta.url), 'utf8');
const GANJIL = '2026/2027 Ganjil';
const MTK = 'Matematika';
const users = [
  { username: 'budi', password: 'x', nama: 'Budi, S.Pd.', role: 'guru', ampu: 'Matematika (VIII A, VIII B)' },
  { username: 'noni', password: 'x', nama: 'Noni, S.Pd.', role: 'walas', ampu: 'Wali Kelas VIII A' },
  { username: 'jauhari.saputra', password: 'x', nama: 'Jauhari Saputra, S.Kom.', role: 'admin', ampu: '' },
];
const siswa = [
  { nis: '1386', nisn: '01', nama: 'ANDRE ARDIANSAH', kelas: 'VIII A', jk: 'L', agama: 'Buddha' },
  { nis: '1408', nisn: '02', nama: 'YOHAN', kelas: 'VIII A', jk: 'L', agama: 'Buddha' },
  { nis: '1500', nisn: '03', nama: 'CITRA', kelas: 'VIII B', jk: 'P', agama: 'Katolik' },
];
// VIII A sudah diatur guru budi (KKM 75, 2 TP, bobot 30/50/20); VIII B belum pernah diatur (semua 0).
const idBudi = createHash('sha256').update('erapor-smp/budi').digest('hex');
const cfg = { kkm: 75, jumlahTp: 2, jumlahFormatif: 2, useBobot: true, pakaiSumatifAkhir: true, bobotFormatif: 30, bobotSumatifLm: 50, bobotSumatifAkhir: 20 };
const komp = JSON.stringify({ pengaturanGuru: { [idBudi + '/' + GANJIL]: { revisi: 1, disimpanPada: 1, config: cfg } } });
const db = {
  tp: [
    { id_tp: 'TP1', mapel: MTK, deskripsi_tp: 'bilangan bulat', teacher_key: 'budi', kelas: 'VIII A' },
    { id_tp: 'TP2', mapel: MTK, deskripsi_tp: 'aljabar dasar', teacher_key: 'budi', kelas: 'VIII A' },
  ],
  nilai: [{ nis: '1386', mapel: MTK, nilai_akhir: 80, tp_tercapai: 'TP1', tp_bimbingan: 'TP2', deskripsi: 'desk andre', komponen_json: komp }],
  walas: [], log: [], gagalSimpan: false
};
function gas(body) {
  db.log.push(body);
  switch (body.action) {
    case 'login': { const u = users.find(u => u.username === body.username); return u ? { status: 'ok', user: u } : { status: 'error', message: 'x' }; }
    case 'getAll': return { status: 'ok', data: { users, siswa, tpList: db.tp, nilai: db.nilai, walas: db.walas } };
    case 'saveNilai': if (db.gagalSimpan) return { status: 'error', message: 'offline' }; return { status: 'ok', message: 'ok' };
    case 'saveWalas': return { status: 'ok', message: 'ok' };
    default: return { status: 'ok', entri: [] };
  }
}
const { JSDOM, VirtualConsole } = await import('jsdom');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const galat = [];
async function device(name, simpanLokal) {
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => { if (!/Could not load|Not implemented: (navigation|HTMLCanvas|window\.scrollTo)|Could not parse CSS stylesheet/.test(e.message)) { galat.push(e.message); console.log(`  [${name}] jsdomError`, e.message.slice(0, 200)); } });
  const dom = new JSDOM(html.replace(/<script src="[^"]*"[^>]*><\/script>/g, ''), {
    url: 'https://app.test/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(win) {
      win.lucide = { createIcons() {} };
      win.structuredClone = structuredClone;
      Object.defineProperty(win, 'crypto', { value: globalThis.crypto, configurable: true });
      win.TextEncoder = TextEncoder; win.Uint8Array = Uint8Array;
      win.CSS = win.CSS || { escape: s => String(s).replace(/["\\]/g, '\\$&') };
      win.alert = () => {};
      win.confirm = () => true;
      win.scrollTo = () => {};
      win.Element.prototype.scrollIntoView = function () {};
      // jsdom tidak menghitung tata letak: anggap elemen terlihat bila tidak berada di dalam .hidden.
      win.Element.prototype.getClientRects = function () { return this.isConnected && !this.closest('.hidden') ? [{}] : []; };
      if (!win.HTMLDialogElement.prototype.close) { win.HTMLDialogElement.prototype.close = function(){}; win.HTMLDialogElement.prototype.showModal = function(){}; }
      if (simpanLokal) for (const [k, v] of Object.entries(simpanLokal)) win.localStorage.setItem(k, v);
      win.fetch = async (url, opts = {}) => {
        const body = opts.method === 'POST' ? JSON.parse(opts.body) : { action: new URL(url).searchParams.get('action') };
        return { json: async () => structuredClone(gas(body)), ok: true };
      };
    }
  });
  await sleep(50);
  const win = dom.window;
  return { win, doc: win.document, ev: code => win.eval(code), close: () => win.close() };
}
async function login(d, u) {
  const doc = d.doc;
  doc.getElementById('login-semester').value = GANJIL;
  doc.getElementById('login-user').value = u; doc.getElementById('login-pass').value = 'x';
  doc.getElementById('btn-login').click();
  for (let i = 0; i < 100 && doc.getElementById('app-screen').classList.contains('hidden'); i++) await sleep(50);
  if (doc.getElementById('app-screen').classList.contains('hidden')) throw new Error('login gagal ' + u);
  await sleep(250);
}
const kartu = d => d.doc.getElementById('panduan-kartu');
const aturan = d => kartu(d)?.dataset.aturan || null;
const tersorot = d => Array.from(d.doc.querySelectorAll('.panduan-sorot'));
const gelembung = d => d.doc.querySelector('.panduan-gelembung')?.textContent || '';
const klikKartu = async (d, pd) => { kartu(d).querySelector(`[data-pd="${pd}"]`).click(); await sleep(250); };
const buka = async (d, js) => { d.ev(js); await sleep(250); };
function ketik(d, input, nilai) {
  input.value = String(nilai);
  input.dispatchEvent(new d.win.Event('input', { bubbles: true }));
  input.dispatchEvent(new d.win.Event('change', { bubbles: true }));
}
let ok = true; const check = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) ok = false; };

// 0. Layar masuk: belum ada panduan
{
  const d = await device('LOGIN');
  await sleep(200);
  check(!kartu(d), 'Layar masuk: kartu panduan tidak tampil');
  check(/@media print[\s\S]*#panduan-kartu/.test(html), 'Kartu, tombol, dan sorotan panduan disembunyikan saat mencetak');
  d.close();
}

// 1. Guru: isi nilai -> ingatkan Simpan Nilai
{
  const d = await device('GURU');
  await login(d, 'budi');
  check(aturan(d) === 'dashboard-guru' && kartu(d).textContent.includes(GANJIL), `Dashboard guru: arahan awal dengan semester aktif (${aturan(d)})`);
  check(tersorot(d).some(el => el.id === 'nav-input-nilai') && gelembung(d) === 'Mulai di sini', 'Dashboard guru: menu Nilai Akademik disorot');
  check(!!d.doc.getElementById('panduan-tombol'), 'Tombol Panduan ada di kepala halaman');

  await buka(d, `selectedKelas = 'VIII A'; selectedMapel = ${JSON.stringify(MTK)}; navigate('input-nilai')`);
  check(aturan(d) === 'nilai-cara', `Input nilai: arahan cara mengisi (${aturan(d)})`);
  check(!tersorot(d).length, 'Input nilai: belum ada sorotan sebelum guru mengetik');

  const sel = d.doc.querySelector('#main-content tbody input[type="number"]');
  ketik(d, sel, 88); await sleep(250);
  check(aturan(d) === 'nilai-belum-simpan', `Setelah mengetik nilai: "Jangan lupa klik Simpan Nilai" (${aturan(d)})`);
  const tombolSimpan = d.doc.querySelector('[onclick^="simpanNilaiKeServer"]');
  check(tersorot(d).includes(tombolSimpan) && gelembung(d) === 'Klik Simpan Nilai', 'Tombol Simpan Nilai disorot dengan tulisan "Klik Simpan Nilai"');

  // Tutup kartu: sorotan tetap ada selama nilai belum disimpan
  await klikKartu(d, 'tutup');
  check(!kartu(d) && tersorot(d).includes(d.doc.querySelector('[onclick^="simpanNilaiKeServer"]')), 'Kartu ditutup: tombol Simpan Nilai tetap disorot');

  // Pindah menu sebelum menyimpan
  await buka(d, `navigate('dashboard')`);
  check(aturan(d) === 'nilai-tertinggal' && /VIII A/.test(kartu(d).textContent), `Pindah ke Dashboard: pengingat nilai VIII A belum disimpan (${aturan(d)})`);
  // Seperti guru memilih kelas lain di menu Nilai (SMP memulihkan pilihan terakhir saat menu dibuka).
  await buka(d, `navigate('input-nilai'); selectedKelas = 'VIII B'; navigate('input-nilai')`);
  check(d.ev('selectedKelas') === 'VIII B' && aturan(d) === 'nilai-tertinggal', `Ganti ke kelas lain: pengingat kelas sebelumnya tetap muncul (${aturan(d)})`);
  await klikKartu(d, 'aksi');
  const ctx = d.ev('PanduanErapor.konteks()');
  check(ctx.tab === 'input-nilai' && ctx.kelas === 'VIII A' && ctx.mapel === MTK && aturan(d) === 'nilai-belum-simpan', `"Kembali & Simpan" membuka lagi VIII A ${ctx.kelas} dan menyorot Simpan Nilai`);

  // Simpan gagal -> kartu gagal, pengingat tetap
  db.gagalSimpan = true;
  d.doc.querySelector('[onclick^="simpanNilaiKeServer"]').click(); await sleep(300);
  check(aturan(d) === 'gagal-simpan', `Simpan gagal: kartu "Penyimpanan belum berhasil" (${aturan(d)})`);
  check(d.ev('PanduanErapor.status().kotorNilai').length === 1, 'Simpan gagal: nilai masih tercatat belum disimpan');

  // Simpan berhasil -> kartu sukses, pengingat hilang
  db.gagalSimpan = false;
  d.doc.querySelector('[onclick^="simpanNilaiKeServer"]').click(); await sleep(300);
  check(aturan(d) === 'nilai-tersimpan', `Simpan berhasil: kartu "Nilai tersimpan" (${aturan(d)})`);
  check(d.ev('PanduanErapor.status().kotorNilai').length === 0 && !tersorot(d).length, 'Simpan berhasil: pengingat dan sorotan hilang');
  await buka(d, `navigate('dashboard')`);
  check(aturan(d) !== 'nilai-tertinggal', 'Sesudah disimpan, pindah menu tidak memunculkan pengingat lagi');

  // Ubah pengaturan -> diarahkan ke Ketik / Edit TP
  await buka(d, `navigate('input-nilai'); if (!document.querySelector('input[onchange*="\\'kkm\\'"]')) toggleKonfigPenilaian()`);
  const kkm = d.doc.querySelector('input[onchange*="\'kkm\'"]');
  ketik(d, kkm, 75); await sleep(300);
  check(aturan(d) === 'nilai-konfig-diubah' && tersorot(d).some(el => (el.getAttribute('onclick') || '').startsWith('openModalTP')), `Ubah KKM: arahan pengaturan tersimpan otomatis + sorot Ketik / Edit TP (${aturan(d)})`);
  check(d.ev('PanduanErapor.status().kotorNilai').length === 0, 'Ubah KKM tidak dianggap nilai belum disimpan');

  // Bobot tidak 100%
  const bobot = d.doc.querySelector('input[onchange*="bobotFormatif"]');
  ketik(d, bobot, 40); await sleep(300);
  check(aturan(d) === 'nilai-bobot' && tersorot(d).some(el => /Total:\s*\d+%/.test(el.textContent)), `Bobot tidak 100%: arahan total bobot harus 100% (${aturan(d)})`);
  d.close();
}

// 2. KKM dan TP masih 0 -> diarahkan ke Atur KKM
{
  const d = await device('GURU-BARU');
  await login(d, 'budi');
  await buka(d, `navigate('input-nilai'); selectedKelas = 'VIII B'; selectedMapel = ${JSON.stringify(MTK)}; navigate('input-nilai')`);
  const kosong = d.ev(`pengaturanBelumDiisi(getPenilaianConfig('VIII B', ${JSON.stringify(MTK)}))`);
  check(!kosong || aturan(d) === 'nilai-konfig-kosong', `Pengaturan masih 0: arahan isi KKM dan Jumlah TP dulu (kosong=${kosong}, ${aturan(d)})`);
  if (kosong) check(tersorot(d).length === 1, 'Pengaturan masih 0: tombol/kotak KKM disorot');
  d.close();
}

// 3. Wali kelas: data wali kelas, cetak rapor
{
  const d = await device('WALAS');
  await login(d, 'noni');
  check(aturan(d) === 'dashboard-walas', `Dashboard wali kelas (${aturan(d)})`);
  await buka(d, `navigate('walas-input')`);
  check(aturan(d) === 'walas-cara', `Data wali kelas: arahan cara mengisi (${aturan(d)})`);
  const catatan = d.doc.querySelector('#main-content tbody textarea');
  ketik(d, catatan, 'Pertahankan prestasi.'); await sleep(250);
  check(aturan(d) === 'walas-belum-simpan' && tersorot(d).includes(d.doc.querySelector('[onclick^="simpanWalasKeServer"]')), `Setelah mengisi catatan: sorot Simpan Data Wali Kelas (${aturan(d)})`);
  await buka(d, `navigate('leger')`);
  check(aturan(d) === 'walas-tertinggal', `Pindah ke Leger: pengingat data wali kelas belum disimpan (${aturan(d)})`);
  await klikKartu(d, 'aksi');
  d.doc.querySelector('[onclick^="simpanWalasKeServer"]').click(); await sleep(300);
  check(aturan(d) === 'walas-tersimpan' && d.ev('PanduanErapor.status().kotorWalas').length === 0, `Simpan Data Wali Kelas berhasil: pengingat hilang (${aturan(d)})`);

  await buka(d, `navigate('cetak-rapor')`);
  await sleep(200);
  const muat = d.doc.querySelector('[onclick^="muatUlangNilaiCetak"]');
  check(aturan(d) === 'cetak-muat-ulang' && tersorot(d).includes(muat), `Cetak Rapor: Muat Ulang Nilai disorot sebelum cetak (${aturan(d)})`);
  muat.click(); await sleep(500);
  check(aturan(d) === 'cetak-siap' && /Skala/.test(kartu(d).textContent), `Sesudah Muat Ulang Nilai: pengingat setelan cetak Chrome A4 + Skala Default (${aturan(d)})`);

  // Jangan tampilkan lagi
  await klikKartu(d, 'sembunyi');
  await buka(d, `navigate('dashboard')`); await buka(d, `navigate('cetak-rapor')`);
  check(aturan(d) !== 'cetak-siap', `"Jangan tampilkan lagi": arahan setelan cetak tidak muncul lagi (${aturan(d)})`);
  check(JSON.parse(d.win.localStorage.getItem('erapor_panduan_v1')).sembunyi.includes('cetak-siap'), 'Pilihan tersimpan di perangkat ini');

  // Matikan semua
  await buka(d, `navigate('walas-input')`);
  await klikKartu(d, 'mati');
  check(!kartu(d) && !tersorot(d).length && d.doc.getElementById('panduan-tombol').dataset.mati === '1', 'Matikan semua panduan: kartu dan sorotan hilang, tombol Panduan abu-abu');
  ketik(d, d.doc.querySelector('#main-content tbody textarea'), 'Ubah lagi'); await sleep(250);
  check(!kartu(d) && !tersorot(d).length, 'Panduan mati: mengetik tidak memunculkan kartu');
  d.doc.getElementById('panduan-tombol').click(); await sleep(250);
  check(aturan(d) === 'walas-belum-simpan', `Klik tombol Panduan: panduan menyala lagi (${aturan(d)})`);
  d.close();
}

// 4. Admin: Simpan Arsip disorot; panduan tidak pernah memanggil server
{
  const d = await device('ADMIN');
  await login(d, 'jauhari.saputra');
  check(aturan(d) === 'dashboard-admin', `Dashboard admin (${aturan(d)})`);
  await buka(d, `navigate('riwayat-database')`);
  for (let i = 0; i < 40 && !d.doc.querySelector('[onclick^="simpanArsipSemesterAktif"]'); i++) await sleep(50);
  await sleep(250);
  check(aturan(d) === 'riwayat-admin' && tersorot(d).includes(d.doc.querySelector('[onclick^="simpanArsipSemesterAktif"]')), `Riwayat: tombol Simpan Arsip disorot untuk admin (${aturan(d)})`);
  const jumlahLog = db.log.length;
  await klikKartu(d, 'tunjuk'); await klikKartu(d, 'tutup');
  d.doc.getElementById('panduan-tombol').click(); await sleep(250);
  check(db.log.length === jumlahLog, 'Menekan tombol di kartu panduan tidak mengirim apa pun ke Apps Script');
  d.close();
}
check(!galat.length, `Tidak ada galat JavaScript (${galat.length})`);
console.log(ok ? 'SEMUA LULUS' : 'ADA YANG GAGAL');
process.exit(ok ? 0 : 1);
