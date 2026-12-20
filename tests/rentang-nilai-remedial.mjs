// Uji: Rentang Nilai Akhir Rapor & nilai perbaikan (remedial), diporting dari e-Rapor SMK.
// - Tanpa rentang: input nilai dan rapor tidak berubah sama sekali.
// - Admin mengatur rentang (disimpan sebagai baris khusus tab TP, berlaku untuk semua guru); baris dari akun
//   selain admin diabaikan.
// - Nilai di bawah minimal "Perlu remedial", di atas maksimal "Perlu koreksi" (BK tidak diperiksa).
// - Guru mapel mengisi nilai perbaikan (bulat, dalam rentang) yang menjadi nilai rapor; nilai awal & perbaikan
//   ikut tersimpan di komponen_json; mengubah nilai komponen menghapus perbaikan lama.
// Data siswa adalah data contoh. Jalankan: node tests/rentang-nilai-remedial.mjs [index.html]   (butuh jsdom)
import { createHash } from 'node:crypto';
import { bukaAplikasi, pemeriksa, sleep } from './lib-smp.mjs';
const file = process.argv[2] || new URL('../index.html', import.meta.url).pathname;
const MTK = 'Matematika', BK = 'Bimbingan dan Konseling';
const users = [
  { username: 'gurumtk', password: 'x', nama: 'Guru MTK', role: 'guru', ampu: 'Matematika' },
  { username: 'admin', password: 'x', nama: 'Admin', role: 'admin', ampu: '' },
  { username: 'guruipa', password: 'x', nama: 'Guru IPA', role: 'guru', ampu: 'Ilmu Pengetahuan Alam' }
];
const siswa = [
  { nis: '7001', nama: 'ANISA PUTRI' }, { nis: '7002', nama: 'BUDI SANTOSO' }, { nis: '7003', nama: 'CITRA LESTARI' }, { nis: '7004', nama: 'DODI SAPUTRA' }
].map(s => ({ ...s, nisn: '', kelas: 'VIII A' }));
const idGuru = createHash('sha256').update('erapor-smp/gurumtk').digest('hex');
const cfgGuru = { kkm: 75, jumlahTp: 2, jumlahFormatif: 0, pakaiSumatifAkhir: false, useBobot: false, bobotFormatif: 0, bobotSumatifLm: 0, bobotSumatifAkhir: 0 };
const komponen = (lm, extra = {}) => JSON.stringify({ formatif: [], sumatifLingkup: lm, sumatifAkhir: 0, kktp: 75,
  pengaturanGuru: { [`${idGuru}/2026/2027 Ganjil`]: { revisi: 5, disimpanPada: 1000, config: cfgGuru } }, ...extra });
const baris = (nis, na, lm, extra) => ({ nis, mapel: MTK, nilai_akhir: na, tp_tercapai: '', tp_bimbingan: '', deskripsi: 'Deskripsi contoh.', komponen_json: komponen(lm, extra) });
const nilaiAwal = () => [
  baris('7001', 60, [60, 60]),   // di bawah minimal 70
  baris('7002', 98, [98, 98]),   // di atas maksimal 95
  baris('7003', 80, [80, 80]),   // dalam rentang
  { nis: '7001', mapel: BK, nilai_akhir: 40, tp_tercapai: '', tp_bimbingan: '', deskripsi: 'BK contoh.', komponen_json: '' },
];
const barisKhusus = (data, kunci = '') => ({ id_tp: 'TP1', mapel: '__erapor_batas_nilai_v1__', deskripsi_tp: `0/1|${JSON.stringify(data)}`, teacher_key: '__erapor__', kelas: kunci });

function buatServer(nilai, tpList = []) {
  const server = { nilai, tpList, saveNilai: [], saveTpScope: [] };
  server.gas = body => {
    switch (body.action) {
      case 'login': { const u = users.find(u => u.username === body.username); return u ? { status: 'ok', user: u } : { status: 'error', message: 'x' }; }
      case 'getAll': return { status: 'ok', data: { users, siswa, tpList: server.tpList, nilai: server.nilai, walas: [] } };
      case 'saveNilai': server.saveNilai.push(body.items); return { status: 'ok', message: 'Tersimpan' };
      case 'saveTpScope': server.saveTpScope.push(body); return { status: 'ok' };
      default: return { status: 'ok' };
    }
  };
  return server;
}
const { check, selesai } = pemeriksa();
const rapor = (ev, nis) => ev(`buildSingleRaporHtml(db.siswa.find(s => s.nis === '${nis}'))`);
const selNilai = (html, mapel) => {
  const m = html.match(new RegExp(`${mapel}</td>\\s*<td[^>]*>([^<]*)</td>`));
  return m ? m[1].trim() : null;
};
const bukaInput = async app => { app.ev(`selectedKelas = 'VIII A'; selectedMapel = 'Matematika'; navigate('input-nilai')`); await sleep(10); };

// 1. Tanpa rentang: tidak ada pemeriksaan, rapor mencetak nilai apa adanya.
{
  const srv = buatServer(nilaiAwal());
  const app = await bukaAplikasi(file, { gas: srv.gas, username: 'gurumtk' });
  const { ev, doc } = app;
  await bukaInput(app);
  check(ev('batasNilai') === null && ev(`batasNilaiMapel('VIII A', 'Matematika')`) === null, 'Tanpa rentang: batasNilai null');
  check(!doc.getElementById('info-batas-nilai') && !doc.querySelector('[data-remedial]'), 'Tanpa rentang: tidak ada info/kotak remedial di input nilai');
  check(![...doc.querySelectorAll('#main-content button')].some(b => /Rentang Nilai/.test(b.textContent)), 'Guru tidak melihat tombol Rentang Nilai');
  check(selNilai(rapor(ev, '7001'), MTK) === '60' && selNilai(rapor(ev, '7002'), MTK) === '98', 'Tanpa rentang: rapor mencetak 60 dan 98');
  ev(`updateKomponenAsesmen('7003', 's', 0, 90)`);
  const k = JSON.parse(ev(`komponenNilaiJson(db.siswa.find(s => s.nis === '7003').nilaiMapel['Matematika'])`));
  check(ev(`db.siswa.find(s => s.nis === '7003').nilaiMapel['Matematika'].nilai`) === 85 && !('nilaiAwal' in k) && !('nilaiPerbaikan' in k), 'Tanpa rentang: hitung nilai sama seperti sebelumnya, komponen_json tanpa kolom baru');
  ev(`updateNilaiPerbaikan('7001', '72')`);
  check(ev(`db.siswa.find(s => s.nis === '7001').nilaiMapel['Matematika'].nilai`) === 60, 'Tanpa rentang: nilai perbaikan tidak bisa diisi');
  check(app.galat.length === 0, 'Tanpa galat jsdom (1)');
  app.dom.window.close();
}

// 2. Admin mengatur rentang 70–95.
let dataTersimpan;
{
  const srv = buatServer(nilaiAwal());
  const app = await bukaAplikasi(file, { gas: srv.gas, username: 'admin' });
  const { ev, doc, win } = app;
  await bukaInput(app);
  const tombol = [...doc.querySelectorAll('#main-content button')].find(b => /Rentang Nilai/.test(b.textContent));
  check(!!tombol, 'Admin melihat tombol Rentang Nilai');
  tombol.click();
  const form = doc.getElementById('form-batas-nilai');
  check(!!form && /Belum diatur/.test(form.textContent), 'Panel rentang terbuka (belum diatur)');
  form.querySelector('[name=minimum]').value = '96';
  form.querySelector('[name=maksimum]').value = '90';
  form.dispatchEvent(new win.Event('submit', { cancelable: true }));
  await sleep(20);
  check(srv.saveTpScope.length === 0 && /tidak boleh melebihi/.test(doc.getElementById('pesan-batas-nilai').textContent), 'Rentang terbalik ditolak, tidak dikirim');
  form.querySelector('[name=minimum]').value = '70';
  form.querySelector('[name=maksimum]').value = '95';
  form.dispatchEvent(new win.Event('submit', { cancelable: true }));
  await sleep(50);
  const kirim = srv.saveTpScope[0];
  dataTersimpan = kirim && JSON.parse(kirim.items[0].replace(/^0\/1\|/, ''));
  check(kirim && kirim.mapel === '__erapor_batas_nilai_v1__' && kirim.teacher_key === '__erapor__' && kirim.kelas === '', 'Rentang dikirim sebagai baris khusus lewat saveTpScope');
  check(dataTersimpan && dataTersimpan.minimum === 70 && dataTersimpan.maksimum === 95 && dataTersimpan.oleh === 'admin' && dataTersimpan.waktu > 0, 'Isi baris khusus: minimum, maksimum, oleh, waktu');
  check(JSON.stringify(ev('batasNilai')) === '{"minimum":70,"maksimum":95}' && !!doc.getElementById('info-batas-nilai'), 'Rentang langsung berlaku di layar admin');
  check(app.galat.length === 0, 'Tanpa galat jsdom (2)');
  app.dom.window.close();
}

// 3. Guru mapel memakai rentang dari Sheets.
let itemsTersimpan;
{
  const srv = buatServer(nilaiAwal(), [barisKhusus(dataTersimpan)]);
  const app = await bukaAplikasi(file, { gas: srv.gas, username: 'gurumtk' });
  const { ev, doc } = app;
  await bukaInput(app);
  check(JSON.stringify(ev('batasNilai')) === '{"minimum":70,"maksimum":95}', 'Guru memuat rentang dari baris khusus admin');
  check(ev(`batasNilaiMapel('VIII A', '${BK}')`) === null, 'BK tidak diperiksa');
  const kotak1 = doc.querySelector('[data-remedial="7001"]'), kotak2 = doc.querySelector('[data-remedial="7002"]');
  check(kotak1 && /Nilai awal 60: Perlu remedial/.test(kotak1.textContent) && /Rapor tercetak "Perlu remedial"/.test(kotak1.textContent), 'Kotak remedial untuk nilai 60');
  check(kotak2 && /Nilai awal 98: Perlu koreksi/.test(kotak2.textContent), 'Kotak koreksi untuk nilai 98');
  check(!doc.querySelector('[data-remedial="7003"]'), 'Nilai 80 tidak diberi kotak');
  let r = rapor(ev, '7001');
  check(selNilai(r, MTK) === 'Perlu remedial' && selNilai(rapor(ev, '7002'), MTK) === 'Perlu koreksi' && selNilai(rapor(ev, '7003'), MTK) === '80', 'Rapor: Perlu remedial / Perlu koreksi / 80');
  check(!/Perlu (remedial|koreksi)<\/td>[\s\S]*Bimbingan dan Konseling/.test(r.slice(r.indexOf('Bimbingan dan Konseling'))), 'Rapor: BK tidak diganti status rentang');
  app.pesan.length = 0;
  ev(`updateNilaiPerbaikan('7001', '65')`);
  check(app.pesan.some(p => /70–95/.test(p)) && ev(`db.siswa.find(s => s.nis === '7001').nilaiMapel['Matematika'].nilai`) === 60, 'Perbaikan di luar rentang ditolak');
  ev(`updateNilaiPerbaikan('7001', '72.5')`);
  check(ev(`db.siswa.find(s => s.nis === '7001').nilaiMapel['Matematika'].nilai`) === 60, 'Perbaikan pecahan ditolak');
  ev(`updateNilaiPerbaikan('7003', '75')`);
  check(ev(`db.siswa.find(s => s.nis === '7003').nilaiMapel['Matematika'].nilaiPerbaikan`) === undefined, 'Nilai dalam rentang tidak bisa diberi perbaikan');
  ev(`updateNilaiPerbaikan('7001', '72')`);
  const d1 = ev(`JSON.stringify(db.siswa.find(s => s.nis === '7001').nilaiMapel['Matematika'])`);
  check(/"nilai":72/.test(d1) && /"nilaiAwal":60/.test(d1) && /"nilaiPerbaikan":72/.test(d1), 'Perbaikan 72 berlaku, nilai awal 60 tercatat');
  check(/Nilai rapor memakai nilai perbaikan 72/.test(doc.querySelector('[data-remedial="7001"]').textContent), 'Kotak remedial menunjukkan perbaikan berlaku');
  check(selNilai(rapor(ev, '7001'), MTK) === 'Perlu remedial', 'Sebelum disimpan, rapor tetap mencetak status nilai tersimpan (draf tidak dicetak)');
  check(ev(`!!drafNilai[getScopeKey('VIII A', 'Matematika')]?.['7001']`), 'Perbaikan masuk draf (belum tersimpan)');
  ev(`updateNilaiPerbaikan('7002', '94')`);
  await ev(`simpanNilaiKeServer()`);
  await sleep(30);
  itemsTersimpan = srv.saveNilai[0];
  const it1 = itemsTersimpan?.find(x => x.nis === '7001'), it3 = itemsTersimpan?.find(x => x.nis === '7003');
  const k1 = it1 && JSON.parse(it1.komponen_json), k3 = it3 && JSON.parse(it3.komponen_json);
  check(it1 && it1.nilai_akhir === 72 && k1.nilaiAwal === 60 && k1.nilaiPerbaikan === 72, 'saveNilai: nilai_akhir 72, komponen_json menyimpan nilai awal & perbaikan');
  check(it3 && it3.nilai_akhir === 80 && !('nilaiAwal' in k3) && !('nilaiPerbaikan' in k3), 'saveNilai: siswa tanpa perbaikan tidak mendapat kolom baru');
  check(selNilai(rapor(ev, '7001'), MTK) === '72', 'Setelah disimpan, rapor mencetak nilai perbaikan 72');
  check(k3 && !('inputLangsung' in Object.values(k3.pengaturanGuru)[0].config), 'saveNilai: pengaturan guru mode komponen tanpa kolom inputLangsung (sama seperti sebelumnya)');
  // Mengubah nilai komponen menghapus perbaikan lama.
  ev(`updateKomponenAsesmen('7001', 's', 0, 62)`);
  const d2 = ev(`JSON.stringify(db.siswa.find(s => s.nis === '7001').nilaiMapel['Matematika'])`);
  check(/"nilai":61/.test(d2) && !/nilaiPerbaikan/.test(d2) && !/nilaiAwal/.test(d2), 'Ubah nilai TP: perbaikan lama dihapus, nilai awal baru 61');
  check(selNilai(rapor(ev, '7001'), MTK) === '72', 'Perubahan yang belum disimpan tidak dicetak: rapor tetap 72');
  check(app.galat.length === 0, 'Tanpa galat jsdom (3)');
  app.dom.window.close();
}

// 4. Muat ulang dari Sheets: perbaikan tersimpan terbaca kembali.
{
  const nilai = itemsTersimpan.map(x => ({ ...x, tp_tercapai: '', tp_bimbingan: '' }));
  const srv = buatServer(nilai, [barisKhusus(dataTersimpan)]);
  const app = await bukaAplikasi(file, { gas: srv.gas, username: 'gurumtk' });
  const { ev, doc } = app;
  await bukaInput(app);
  const d = ev(`JSON.stringify(db.siswa.find(s => s.nis === '7001').nilaiMapel['Matematika'])`);
  check(/"nilai":72/.test(d) && /"nilaiAwal":60/.test(d) && /"nilaiPerbaikan":72/.test(d), 'Muat ulang: nilai perbaikan terbaca dari komponen_json');
  check(/Nilai rapor memakai nilai perbaikan 72/.test(doc.querySelector('[data-remedial="7001"]')?.textContent || ''), 'Muat ulang: kotak remedial menampilkan perbaikan');
  check(selNilai(rapor(ev, '7001'), MTK) === '72' && selNilai(rapor(ev, '7002'), MTK) === '94', 'Muat ulang: rapor 72 dan 94');
  // Ubah KKM tidak menghitung ulang nilai; ubah jumlah TP menghitung ulang tetapi nilai awal tetap → perbaikan tetap.
  ev(`updatePenilaianConfigField('kkm', 76)`);
  check(ev(`db.siswa.find(s => s.nis === '7001').nilaiMapel['Matematika'].nilai`) === 72, 'Ubah KKM: perbaikan tetap berlaku');
  check(app.galat.length === 0, 'Tanpa galat jsdom (4)');
  app.dom.window.close();
}

// 5. Baris dari akun bukan admin diabaikan; admin bisa mematikan rentang.
{
  const srv = buatServer(nilaiAwal(), [barisKhusus({ minimum: 80, maksimum: 90, oleh: 'gurumtk', waktu: 1 })]);
  const app = await bukaAplikasi(file, { gas: srv.gas, username: 'guruipa' });
  check(app.ev('batasNilai') === null, 'Rentang dari akun guru diabaikan');
  app.dom.window.close();
}
{
  const srv = buatServer(nilaiAwal(), [barisKhusus(dataTersimpan)]);
  const app = await bukaAplikasi(file, { gas: srv.gas, username: 'admin' });
  const { ev, doc } = app;
  await bukaInput(app);
  ev('toggleAturBatasNilai()');
  const matikan = [...doc.querySelectorAll('#form-batas-nilai button')].find(b => /Matikan/.test(b.textContent));
  check(!!matikan, 'Tombol Matikan Rentang tampil saat rentang aktif');
  matikan.click();
  await sleep(50);
  const kirim = srv.saveTpScope[0];
  const isi = kirim && JSON.parse(kirim.items[0].replace(/^0\/1\|/, ''));
  check(isi && isi.aktif === false && isi.oleh === 'admin' && ev('batasNilai') === null, 'Matikan: baris khusus aktif:false terkirim, rentang tidak berlaku');
  check(!doc.getElementById('info-batas-nilai'), 'Matikan: info rentang hilang dari input nilai');
  app.dom.window.close();
}
selesai();
