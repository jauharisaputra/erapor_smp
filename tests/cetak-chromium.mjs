// Uji Chromium (tanpa layar) menu Cetak Rapor: dibuka sebagai admin, wali kelas, dan guru mapel lewat formulir
// login dengan Apps Script tiruan; setiap panel baru (Tanda Tangan Digital, Biodata, Cetak Massal, Atur Halaman Cetak
// dan logo latar, Muat Ulang Nilai, Impor Foto Massal dari ZIP) dijalankan dan tidak boleh ada pageerror.
// Atur Halaman Cetak juga diuji dengan PDF sungguhan: rapor berdeskripsi panjang yang tadinya 4 halaman laporan
// (BK sendirian di halaman 3) menjadi 3 halaman dengan pilihan "BK bersama bagian akhir".
// Impor foto memakai ZIP berisi PNG asli, jadi pembacaan ZIP dan pengecilan lewat kanvas ikut teruji.
// Jalankan: CHROMIUM=/jalur/chromium PLAYWRIGHT=/jalur/playwright-core/index.mjs TW_CSS=/jalur/tailwind.css \
//   node tests/cetak-chromium.mjs [index.html]
// TW_CSS = CSS Tailwind hasil kompilasi untuk index.html (pengganti CDN). Tanpa TW_CSS, uji jumlah halaman PDF dilewati
// karena tata letak tanpa Tailwind tidak sama dengan aplikasi.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { deflateRawSync, deflateSync, crc32 } from 'node:zlib';

const { chromium } = await import(process.env.PLAYWRIGHT || '/tmp/tools/node_modules/playwright-core/index.mjs');
const fileHtml = process.argv[2] || new URL('../index.html', import.meta.url);
const html = fs.readFileSync(fileHtml, 'utf8');
let lulus = 0, gagal = 0;
const cek = (k, n) => { if (k) { lulus++; console.log('ok -', n); } else { gagal++; console.log('GAGAL -', n); } };

// PNG warna polos (lebar x tinggi) tanpa pustaka.
function png(w, h, [r, g, b]) {
  const chunk = (tipe, data) => { const t = Buffer.from(tipe); const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const c = Buffer.alloc(4); c.writeUInt32BE(crc32(Buffer.concat([t, data]))); return Buffer.concat([len, t, data, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const baris = Buffer.alloc(1 + w * 3); for (let x = 0; x < w; x++) { baris[1 + x * 3] = r; baris[2 + x * 3] = g; baris[3 + x * 3] = b; }
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(Buffer.concat(Array(h).fill(baris)))), chunk('IEND', Buffer.alloc(0))]);
}
function zip(entri) {
  const lokal = [], pusat = []; let off = 0;
  for (const e of entri) {
    const nama = Buffer.from(e.nama); const data = deflateRawSync(e.isi);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(8, 8); h.writeUInt32LE(crc32(e.isi), 14); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(e.isi.length, 22); h.writeUInt16LE(nama.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(8, 10); c.writeUInt32LE(crc32(e.isi), 16); c.writeUInt32LE(data.length, 20); c.writeUInt32LE(e.isi.length, 24); c.writeUInt16LE(nama.length, 28); c.writeUInt32LE(off, 42);
    lokal.push(h, nama, data); pusat.push(c, nama); off += 30 + nama.length + data.length;
  }
  const cd = Buffer.concat(pusat); const z = Buffer.alloc(22);
  z.writeUInt32LE(0x06054b50, 0); z.writeUInt16LE(entri.length, 8); z.writeUInt16LE(entri.length, 10); z.writeUInt32LE(cd.length, 12); z.writeUInt32LE(off, 16);
  return Buffer.concat([...lokal, cd, z]);
}
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cetak-chromium-'));
const fileZip = path.join(dir, 'foto-vii-a.zip');
fs.writeFileSync(fileZip, zip([{ nama: 'Foto/BUN_FRANSISCA.png', isi: png(600, 800, [70, 130, 180]) }, { nama: 'Foto/Orang Lain.png', isi: png(60, 80, [0, 0, 0]) }]));

// Apps Script tiruan.
const GAS = 'https://gas.test/exec';
const users = [
  { username: 'admin.smp', password: 'x', nama: 'Admin SMP', role: 'admin', ampu: 'Kurikulum' },
  { username: 'noni', password: 'x', nama: 'Noni', role: 'walas', ampu: 'Wali Kelas VII A' },
  { username: 'guru1', password: 'x', nama: 'Guru Satu', role: 'guru', ampu: 'Matematika (VII A)' },
];
const siswa = [
  { nis: '1301', nisn: '1', nama: 'Bun Fransisca', kelas: 'VII A' },
  { nis: '1302', nisn: '2', nama: 'Davies Pratama', kelas: 'VII A' },
  { nis: '1381', nisn: '3', nama: 'Siswa Delapan', kelas: 'VIII A' },
];
const nilai = [{ nis: '1301', mapel: 'Matematika', nilai_akhir: 80, deskripsi: 'baik' }, { nis: '1381', mapel: 'Matematika', nilai_akhir: 81, deskripsi: 'baik' }];
let tp = [];
const gas = body => {
  switch (body.action) {
    case 'getAll': return { status: 'ok', data: { users, siswa, tpList: tp, nilai, walas: [] } };
    case 'login': { const u = users.find(x => x.username === body.username && x.password === body.password); return u ? { status: 'ok', user: u } : { status: 'error', message: 'salah' }; }
    case 'saveTpScope': {
      const sama = t => t.teacher_key === body.teacher_key && String(t.kelas || '') === String(body.kelas || '') && t.mapel === body.mapel;
      tp = tp.filter(t => !sama(t)).concat((body.items || []).map((teks, i) => ({ id_tp: 'TP' + (i + 1), mapel: body.mapel, deskripsi_tp: teks, teacher_key: body.teacher_key, kelas: body.kelas || '' })));
      return { status: 'ok' };
    }
    default: return { status: 'ok' };
  }
};

const twCss = process.env.TW_CSS ? fs.readFileSync(process.env.TW_CSS, 'utf8') : '';
const twJs = `(()=>{const s=document.createElement('style');s.textContent=${JSON.stringify(twCss)};(document.head||document.documentElement).appendChild(s);})();`;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/tmp/chromium', args: ['--no-sandbox'] });
async function sesi(username, langkah) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(url => { if (!localStorage.getItem('erapor_smp_gas_url')) localStorage.setItem('erapor_smp_gas_url', url); }, GAS);
  const page = await ctx.newPage();
  const galat = [];
  page.on('pageerror', e => galat.push(String(e)));
  page.on('dialog', d => { page.__dialog = d.message(); d.accept(); });
  await page.route('**/*', r => {
    const u = r.request().url();
    if (u === 'http://localhost:3000/') return r.fulfill({ contentType: 'text/html', body: html });
    if (u.startsWith(GAS)) {
      const body = r.request().method() === 'POST' ? JSON.parse(r.request().postData()) : { action: new URL(u).searchParams.get('action') };
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify(gas(body)) });
    }
    if (u.startsWith('https://unpkg.com/lucide')) return r.fulfill({ contentType: 'text/javascript', body: 'window.lucide={createIcons(){}}' });
    if (u.startsWith('https://cdn.tailwindcss.com')) return r.fulfill({ contentType: 'text/javascript', body: twJs });
    return r.abort();
  });
  await page.goto('http://localhost:3000/');
  await page.waitForFunction(() => typeof syncSedangJalan !== 'undefined' && !syncSedangJalan && db.users.length > 0, null, { timeout: 15000 });
  await page.fill('#login-user', username);
  await page.fill('#login-pass', 'x');
  await page.click('#btn-login');
  await page.waitForFunction(() => !!currentUser && !document.getElementById('app-screen').classList.contains('hidden'), null, { timeout: 15000 });
  await langkah(page);
  cek(!galat.length, `${username}: tanpa pageerror${galat.length ? ' — ' + galat.join(' | ') : ''}`);
  await ctx.close();
}
const klik = async (page, teks) => { await page.locator('#main-content button', { hasText: teks }).first().click(); await page.waitForTimeout(150); };
const bisaCetak = async page => page.evaluate(() => bolehMenu('cetak-rapor'));

await sesi('admin.smp', async page => {
  await page.evaluate(() => { selectedKelas = 'VII A'; navigate('cetak-rapor'); });
  await page.waitForTimeout(300);
  cek(await page.locator('#print-area .rapor-sheet').count() > 0, 'Admin: pratinjau rapor tampil');
  await klik(page, 'Tanda Tangan Digital');
  cek(await page.locator('#pad-kepsek').count() === 1, 'Admin: panel Tanda Tangan Digital terbuka');
  await klik(page, 'Sampul, Biodata');
  cek(await page.locator('#biodata-k10-panel').count() === 1, 'Admin: panel Biodata terbuka');
  await klik(page, 'Cetak Massal');
  cek(await page.locator('#cetak-massal-panel').count() === 1, 'Admin: panel Cetak Massal terbuka');
  await page.evaluate(() => { window.print = () => { window.__dicetak = 1; }; });
  await page.locator('#cetak-massal-panel button', { hasText: 'Pratinjau Terpilih' }).click();
  await page.waitForTimeout(200);
  cek(await page.locator('#print-area .rapor-paket').count() === 2, 'Admin: Pratinjau Terpilih menampilkan 2 siswa');
  await klik(page, 'Atur Halaman Cetak');
  cek(await page.locator('#atur-halaman-panel').count() === 1, 'Admin: panel Atur Halaman Cetak terbuka');
  await page.locator('[data-atur-logo]').uncheck();
  await page.waitForTimeout(150);
  await page.locator('#atur-tombol-simpan').click();
  await page.waitForTimeout(300);
  cek(tp.some(t => t.mapel === '__erapor_atur_cetak_v1__' && t.kelas === 'VII A'), 'Admin: saklar Logo latar tersimpan ke Apps Script tiruan');
  await klik(page, 'Muat Ulang Nilai');
  await page.waitForTimeout(400);
  cek(await page.locator('[data-atur-logo]').isChecked() === false, 'Admin: setelah Muat Ulang Nilai logo latar tetap mati');
  // Impor foto massal dari ZIP (PNG asli, dikecilkan lewat kanvas ke JPEG 240x320).
  await page.setInputFiles('#foto-massal-input', fileZip);
  await page.waitForFunction(() => { const s = db.siswa.find(x => x.nis === '1301'); return !!(s && s.biodata && s.biodata.foto); }, null, { timeout: 10000 });
  await page.waitForTimeout(200);
  const info = await page.evaluate(() => new Promise(ok => { const f = db.siswa.find(x => x.nis === '1301').biodata.foto; const im = new Image(); im.onload = () => ok({ jenis: f.slice(0, 15), w: im.naturalWidth, h: im.naturalHeight }); im.src = f; }));
  cek(info.jenis === 'data:image/jpeg' && info.w === 240 && info.h === 320, `Impor ZIP: foto Bun Fransisca JPEG 240x320 (${JSON.stringify(info)})`);
  cek((page.__dialog || '').includes('1 foto terpasang') && page.__dialog.includes('Orang Lain.png'), 'Impor ZIP: pesan ringkasan');
  await page.evaluate(() => { selectedKelas = 'VII A'; navigate('cetak-rapor'); });
  await page.waitForTimeout(200);
  cek(await page.evaluate(() => document.getElementById('print-area').innerHTML.includes(db.siswa.find(x => x.nis === '1301').biodata.foto)), 'Foto tampil di halaman identitas');
});
await sesi('noni', async page => {
  await page.evaluate(() => navigate('cetak-rapor'));
  await page.waitForTimeout(300);
  cek(await page.evaluate(() => selectedKelas) === 'VII A' && await page.locator('#print-area .rapor-sheet').count() > 0, 'Walas: Cetak Rapor kelas binaan tampil');
  cek(await page.evaluate(() => document.getElementById('print-area').classList.contains('tanpa-logo-latar')), 'Walas: memakai pengaturan logo latar dari admin');
  await klik(page, 'Tanda Tangan Digital');
  await klik(page, 'Cetak Massal');
  cek(await page.locator('#cetak-massal-panel [data-cm-nis]').count() === 2, 'Walas: Cetak Massal berisi siswa VII A');
  await klik(page, 'Atur Halaman Cetak');
  await page.locator('[data-atur-logo]').check();
  await page.waitForTimeout(150);
  await page.locator('#atur-tombol-simpan').click();
  await page.waitForTimeout(300);
  cek(JSON.parse(tp.find(t => t.mapel === '__erapor_atur_cetak_v1__' && t.kelas === 'VII A').deskripsi_tp.replace(/^\d+\/\d+\|/, '')).oleh === 'noni', 'Walas: dapat mengubah logo latar kelasnya');
  // Deskripsi panjang: rapor 4 halaman laporan dengan BK sendirian di halaman 3.
  await page.evaluate(() => {
    const st = getStrukturKurikulumSmp('VII A');
    const s = db.siswa.find(x => x.nis === '1301');
    [...st.wajib, ...st.pilihan, ...st.muatanLokal].slice(0, 13).forEach((m, j) => {
      s.nilaiMapel[m] = { nilai: 75 + j, deskripsi: 'Menunjukkan penguasaan yang baik dalam materi pokok dan penerapannya dalam kehidupan sehari-hari, '.repeat(4 + (j % 2)) + 'akhir.' };
    });
    s.nilaiMapel[st.layanan[0]] = { nilai: 85, deskripsi: 'Peserta didik mampu mengenali potensi diri.' };
    updatePreviewRapor('1301');
  });
  const halamanPdf = async () => { await page.waitForTimeout(300); const pdf = await page.pdf({ preferCSSPageSize: true, format: 'A4' }); return (pdf.toString('latin1').match(/\/Type\s*\/Page(?![s\w])/g) || []).length; };
  if (!twCss) { console.log('lewati - uji jumlah halaman PDF (TW_CSS tidak diberikan)'); return; }
  const sebelum = await halamanPdf();
  cek(sebelum === 6, `Deskripsi panjang, tata letak bawaan: sampul + identitas + 4 halaman laporan (${sebelum})`);
  await page.locator('[data-atur-preset="bk-akhir"]').click();
  await page.waitForTimeout(300);
  await page.evaluate(() => { document.getElementById('select-siswa-rapor').value = '1301'; updatePreviewRapor('1301'); });
  const sesudah = await halamanPdf();
  cek(sesudah === 5, `BK bersama bagian akhir: 3 halaman laporan (${sesudah})`);
  cek(await page.locator('#print-area .rapor-sheet.rapor-atur').count() === 1 && (await page.locator('#peringatan-tata-letak').textContent()).includes('tidak muat'), 'Pratinjau tata letak atur dan peringatan halaman 1 tidak muat');
});
await sesi('guru1', async page => {
  cek(await bisaCetak(page) === false, 'Guru mapel: menu Cetak Rapor tidak tersedia');
  await page.evaluate(() => navigate('cetak-rapor'));
  await page.waitForTimeout(200);
  cek(await page.locator('#print-area').count() === 0, 'Guru mapel: halaman Cetak Rapor tidak ditampilkan');
});
await browser.close();
fs.rmSync(dir, { recursive: true, force: true });
console.log(`cetak-chromium: ${lulus} lulus, ${gagal} gagal`);
if (gagal) process.exit(1);
