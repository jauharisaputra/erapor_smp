// Uji: Cara Input Nilai "Nilai Akhir Langsung" di menu Input Nilai, diporting dari e-Rapor SMK.
// - Pilihan cara input tersimpan di pengaturan penilaian guru (inputLangsung) dan tidak menghitung ulang nilai.
// - Guru mengetik nilai akhir rapor; nilai menjadi draf dan baru tersimpan lewat Simpan Nilai & Pengaturan.
// - Deskripsi tersimpan dipertahankan; nilai di luar rentang (bila admin mengatur rentang) diberi pesan.
// - Template & impor Excel memakai kolom Nilai Akhir.
// - Akun lain (wali kelas) hanya melihat (pengaturan lihat-saja SMP tetap berlaku).
// Data siswa adalah data contoh. Jalankan: node tests/nilai-akhir-langsung.mjs [index.html]   (butuh jsdom, xlsx)
import { createHash } from 'node:crypto';
import { bukaAplikasi, pemeriksa, sleep, berkasExcel, XLSX } from './lib-smp.mjs';
const file = process.argv[2] || new URL('../index.html', import.meta.url).pathname;
const MTK = 'Matematika';
const users = [
  { username: 'gurumtk', password: 'x', nama: 'Guru MTK', role: 'guru', ampu: 'Matematika' },
  { username: 'walas8a', password: 'x', nama: 'Wali VIII A', role: 'walas', ampu: 'Wali Kelas VIII A' },
  { username: 'admin', password: 'x', nama: 'Admin', role: 'admin', ampu: '' }
];
const siswa = [
  { nis: '7001', nama: 'ANISA PUTRI' }, { nis: '7002', nama: 'BUDI SANTOSO' }, { nis: '7003', nama: 'CITRA LESTARI' }
].map(s => ({ ...s, nisn: '', kelas: 'VIII A' }));
siswa.push({ nis: '7101', nisn: '', nama: 'SISWA KELAS LAIN', kelas: 'VIII B' });
const idGuru = createHash('sha256').update('erapor-smp/gurumtk').digest('hex');
const cfgGuru = { kkm: 75, jumlahTp: 2, jumlahFormatif: 0, pakaiSumatifAkhir: false, useBobot: false, bobotFormatif: 0, bobotSumatifLm: 0, bobotSumatifAkhir: 0 };
const komponen = (lm, cfg = cfgGuru) => JSON.stringify({ formatif: [], sumatifLingkup: lm, sumatifAkhir: 0, kktp: 75,
  pengaturanGuru: { [`${idGuru}/2026/2027 Ganjil`]: { revisi: 5, disimpanPada: 1000, config: cfg } } });
const baris = (nis, na, lm, cfg) => ({ nis, mapel: MTK, nilai_akhir: na, tp_tercapai: '', tp_bimbingan: '', deskripsi: `Deskripsi tersimpan ${nis}.`, komponen_json: komponen(lm, cfg) });
function buatServer(nilai, tpList = []) {
  const server = { nilai, tpList, saveNilai: [] };
  server.gas = body => {
    switch (body.action) {
      case 'login': { const u = users.find(u => u.username === body.username); return u ? { status: 'ok', user: u } : { status: 'error', message: 'x' }; }
      case 'getAll': return { status: 'ok', data: { users, siswa, tpList: server.tpList, nilai: server.nilai, walas: [] } };
      case 'saveNilai': server.saveNilai.push(body.items); return { status: 'ok', message: 'Tersimpan' };
      default: return { status: 'ok' };
    }
  };
  return server;
}
const { check, selesai } = pemeriksa();
const nilaiSiswa = (ev, nis) => ev(`db.siswa.find(s => s.nis === '${nis}').nilaiMapel['Matematika']?.nilai`);
const bukaInput = async app => { app.ev(`selectedKelas = 'VIII A'; selectedMapel = 'Matematika'; navigate('input-nilai')`); await sleep(10); };
const ketik = (app, nis, teks) => {
  const input = app.doc.querySelector(`input[data-nis="${nis}"]`);
  input.value = teks;
  input.dispatchEvent(new app.win.Event('input', { bubbles: true }));
  return input;
};

let itemsTersimpan;
{
  const srv = buatServer([baris('7001', 80, [80, 80]), baris('7002', 70, [70, 70])]);
  const app = await bukaAplikasi(file, { gas: srv.gas, username: 'gurumtk' });
  const { ev, doc } = app;
  await bukaInput(app);
  const pilih = doc.getElementById('cara-input-nilai');
  check(pilih && pilih.value === 'komponen' && !pilih.disabled, 'Pilihan "Cara Input Nilai" ada, bawaan Komponen & TP');
  check(!doc.getElementById('info-nilai-langsung') && !doc.querySelector('input[data-nis]'), 'Mode komponen: tampilan lama');
  pilih.value = 'langsung';
  pilih.dispatchEvent(new app.win.Event('change'));
  await sleep(10);
  check(ev(`getPenilaianConfig('VIII A', 'Matematika').inputLangsung`) === true, 'Pengaturan guru: inputLangsung = true');
  check(nilaiSiswa(ev, '7001') === 80 && nilaiSiswa(ev, '7002') === 70 && ev(`Object.keys(drafNilai).length`) === 0, 'Ganti cara input tidak menghitung ulang/menjadikan draf');
  check(!!doc.getElementById('info-nilai-langsung') && doc.querySelectorAll('input[data-nis]').length === 3, 'Mode langsung: kolom Nilai Akhir Rapor untuk 3 siswa');
  check(![...doc.querySelectorAll('#main-content button')].some(b => /Atur KKM|Ketik \/ Ubah TP|Reset Kelas/.test(b.textContent)), 'Mode langsung: tombol KKM/TP/Reset disembunyikan');
  check(doc.querySelector('input[data-nis="7001"]').value === '80' && /Deskripsi tersimpan 7001/.test(doc.getElementById('main-content').textContent), 'Nilai & deskripsi tersimpan tampil');
  const inp = ketik(app, '7001', '88');
  check(nilaiSiswa(ev, '7001') === 88 && ev(`!!drafNilai[getScopeKey('VIII A','Matematika')]['7001']`), 'Ketik 88: masuk draf');
  check(doc.activeElement === inp || doc.querySelector('input[data-nis="7001"]') === inp, 'Mengetik tidak menggambar ulang tabel');
  ketik(app, '7002', 'abc');
  check(nilaiSiswa(ev, '7002') === 70 && /0 hingga 100/.test(doc.querySelector('input[data-nis="7002"]').parentElement.textContent), 'Isi bukan angka: pesan, nilai tidak berubah');
  ketik(app, '7002', '101');
  check(nilaiSiswa(ev, '7002') === 70, 'Lebih dari 100 ditolak');
  ketik(app, '7002', '70');
  check(!ev(`drafNilai[getScopeKey('VIII A','Matematika')]?.['7002']`), 'Kembali ke nilai tersimpan: draf dibuang');
  ketik(app, '7003', '77,5');
  check(nilaiSiswa(ev, '7003') === 77.5, 'Siswa tanpa nilai: 77,5 terbaca 77.5');
  ketik(app, '7003', '');
  check(!(nilaiSiswa(ev, '7003') > 0) && !ev(`drafNilai[getScopeKey('VIII A','Matematika')]?.['7003']`), 'Kosongkan: kembali tanpa nilai');
  ketik(app, '7003', '90');
  const r = ev(`buildSingleRaporHtml(db.siswa.find(s => s.nis === '7001'))`);
  check(/Matematika<\/td>\s*<td[^>]*>80<\/td>/.test(r) && /Deskripsi tersimpan 7001/.test(r), 'Sebelum disimpan, rapor tetap mencetak nilai tersimpan 80 (draf tidak dicetak)');
  // Template Excel
  let tulis;
  app.win.XLSX.writeFile = (wb, nama) => { tulis = { wb, nama }; };
  ev('downloadTemplateNilaiExcel()');
  const aoa = tulis && app.win.XLSX.utils.sheet_to_json(tulis.wb.Sheets['Template Nilai'], { header: 1 });
  check(aoa && aoa[0].join('|') === 'NIS|Nama Siswa|Kelas|Mata Pelajaran|Nilai Akhir' && aoa[1][4] === 88, 'Template Excel: kolom Nilai Akhir berisi nilai sekarang');
  // Simpan
  await ev('simpanNilaiKeServer()');
  await sleep(30);
  itemsTersimpan = srv.saveNilai[0];
  const it = Object.fromEntries((itemsTersimpan || []).map(x => [x.nis, x]));
  const k1 = it['7001'] && JSON.parse(it['7001'].komponen_json);
  const cfgSimpan = k1 && Object.values(k1.pengaturanGuru)[0].config;
  check(it['7001']?.nilai_akhir === 88 && it['7002']?.nilai_akhir === 70 && it['7003']?.nilai_akhir === 90, 'saveNilai: 88, 70, 90');
  check(it['7001']?.deskripsi === 'Deskripsi tersimpan 7001.', 'saveNilai: deskripsi tersimpan dipertahankan');
  check(cfgSimpan && cfgSimpan.inputLangsung === true, 'saveNilai: pengaturan guru menyimpan inputLangsung');
  check(ev(`Object.keys(drafNilai).length`) === 0, 'Setelah simpan: draf kosong');
  const r2 = ev(`buildSingleRaporHtml(db.siswa.find(s => s.nis === '7001'))`);
  check(/Matematika<\/td>\s*<td[^>]*>88<\/td>/.test(r2) && /Deskripsi tersimpan 7001/.test(r2), 'Setelah disimpan, rapor memakai nilai langsung 88 dengan deskripsi tersimpan');
  check(app.galat.length === 0, 'Tanpa galat jsdom (1)');
  app.dom.window.close();
}

// Muat ulang + impor Excel + rentang nilai + wali kelas lihat saja.
{
  const nilai = itemsTersimpan.map(x => ({ ...x, tp_tercapai: '', tp_bimbingan: '' }));
  const batas = { id_tp: 'TP1', mapel: '__erapor_batas_nilai_v1__', deskripsi_tp: `0/1|${JSON.stringify({ minimum: 70, maksimum: 95, oleh: 'admin', waktu: 1 })}`, teacher_key: '__erapor__', kelas: '' };
  const srv = buatServer(nilai, [batas]);
  const app = await bukaAplikasi(file, { gas: srv.gas, username: 'gurumtk', confirm: () => false });
  const { ev, doc, win } = app;
  await bukaInput(app);
  check(doc.getElementById('cara-input-nilai').value === 'langsung' && doc.querySelector('input[data-nis="7001"]').value === '88', 'Muat ulang: cara input langsung & nilai 88 terbaca dari Sheets');
  ketik(app, '7002', '60');
  check(/Perlu remedial · Rentang 70–95/.test(doc.querySelector('input[data-nis="7002"]').parentElement.textContent), 'Rentang aktif: 60 diberi pesan Perlu remedial');
  ketik(app, '7002', '70');
  // Impor Excel nilai akhir
  const input = doc.getElementById('nilai-excel-input');
  Object.defineProperty(input, 'files', { value: [berkasExcel(win, [['NIS', 'Nama Siswa', 'Kelas', 'Mata Pelajaran', 'Nilai Akhir'],
    ['7001', 'ANISA PUTRI', 'VIII A', MTK, 91], ['7002', 'BUDI SANTOSO', 'VIII A', MTK, ''], ['7003', 'CITRA', 'VIII A', MTK, 'x'],
    ['7101', 'LAIN', 'VIII B', MTK, 80], ['9999', 'TIDAK ADA', 'VIII A', MTK, 80]], 'nilai.xlsx')], configurable: true });
  app.pesan.length = 0;
  input.dispatchEvent(new win.Event('change'));
  for (let i = 0; i < 50 && !app.pesan.length; i++) await sleep(20);
  const ringkas = app.pesan.join('\n');
  check(nilaiSiswa(ev, '7001') === 91 && nilaiSiswa(ev, '7002') === 70 && nilaiSiswa(ev, '7003') === 90, 'Impor Excel: 91 masuk, sel kosong & tidak valid dilewati');
  check(/Siswa diperbarui: 1/.test(ringkas) && /kelas lain, dilewati: 1/.test(ringkas) && /tidak ada di data siswa: 1/.test(ringkas) && /CITRA LESTARI: "x"/.test(ringkas), 'Impor Excel: ringkasan jelas');
  check(srv.saveNilai.length === 0 && app.pesan.some(p => /belum tersimpan/.test(p)), 'Impor Excel: tidak langsung disimpan bila konfirmasi ditolak');
  check(app.galat.length === 0, 'Tanpa galat jsdom (2)');
  app.dom.window.close();
}
{
  const nilai = itemsTersimpan.map(x => ({ ...x, tp_tercapai: '', tp_bimbingan: '' }));
  const srv = buatServer(nilai);
  const app = await bukaAplikasi(file, { gas: srv.gas, username: 'walas8a' });
  const { ev, doc } = app;
  await bukaInput(app);
  const pilih = doc.getElementById('cara-input-nilai');
  const inp = doc.querySelector('input[data-nis="7001"]');
  check(pilih?.disabled && pilih.value === 'langsung', 'Wali kelas: cara input terlihat (langsung) tetapi terkunci');
  check(inp && inp.closest('fieldset')?.disabled, 'Wali kelas: kolom nilai langsung terkunci (lihat saja)');
  app.pesan.length = 0;
  inp.value = '50'; ev(`updateNilaiLangsung(document.querySelector('input[data-nis="7001"]'))`);
  check(nilaiSiswa(ev, '7001') === 88 && app.pesan.some(p => /dikelola oleh/.test(p)), 'Wali kelas: perubahan ditolak');
  check(app.galat.length === 0, 'Tanpa galat jsdom (3)');
  app.dom.window.close();
}
selesai();
