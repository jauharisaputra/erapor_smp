// Uji: "Gabungkan Nilai 2 Guru" di menu Input Nilai, diporting dari e-Rapor SMK.
// - Dua file Excel digabung per NIS dengan bobot Guru 1 : Guru 2.
// - Kedua file berisi Nilai Akhir -> diterapkan sebagai Nilai Akhir Langsung (cara input ikut berganti).
// - File berisi komponen -> komponen gabungan masuk ke nilai komponen, nilai akhir/TP dihitung pengaturan mapel.
// - Terapkan hanya mengisi draf; tidak ada penyimpanan ke Sheets sampai tombol Simpan ditekan.
// - Kelas/mapel berbeda ditolak; NIS duplikat/tidak dikenal/kosong dicatat; akun lihat-saja tidak mendapat tombol.
// Data siswa adalah data contoh. Jalankan: node tests/gabung-nilai-2-guru.mjs [index.html]   (butuh jsdom, xlsx)
import { createHash } from 'node:crypto';
import { bukaAplikasi, pemeriksa, sleep, berkasExcel } from './lib-smp.mjs';
const file = process.argv[2] || new URL('../index.html', import.meta.url).pathname;
const MTK = 'Matematika';
const users = [
  { username: 'gurumtk', password: 'x', nama: 'Guru MTK', role: 'guru', ampu: 'Matematika' },
  { username: 'walas8a', password: 'x', nama: 'Wali VIII A', role: 'walas', ampu: 'Wali Kelas VIII A' }
];
const siswa = [
  { nis: '7001', nama: 'ANISA PUTRI' }, { nis: '7002', nama: 'BUDI SANTOSO' }, { nis: '7003', nama: 'CITRA LESTARI' }, { nis: '7004#2', nama: 'DODI SAPUTRA' }
].map(s => ({ ...s, nisn: '', kelas: 'VIII A' }));
siswa.push({ nis: '7101', nisn: '', nama: 'SISWA KELAS LAIN', kelas: 'VIII B' });
const idGuru = createHash('sha256').update('erapor-smp/gurumtk').digest('hex');
const cfgGuru = { kkm: 75, jumlahTp: 2, jumlahFormatif: 0, pakaiSumatifAkhir: true, useBobot: false, bobotFormatif: 0, bobotSumatifLm: 0, bobotSumatifAkhir: 0 };
const komponen = lm => JSON.stringify({ formatif: [], sumatifLingkup: lm, sumatifAkhir: 70, kktp: 75,
  pengaturanGuru: { [`${idGuru}/2026/2027 Ganjil`]: { revisi: 5, disimpanPada: 1000, config: cfgGuru } } });
const nilaiAwal = () => [{ nis: '7001', mapel: MTK, nilai_akhir: 70, tp_tercapai: '', tp_bimbingan: '', deskripsi: 'Deskripsi lama.', komponen_json: komponen([70, 70]) }];
const tpList = [
  { id_tp: 'TP1', mapel: MTK, deskripsi_tp: 'menyelesaikan persamaan linear', teacher_key: 'gurumtk', kelas: 'VIII A' },
  { id_tp: 'TP2', mapel: MTK, deskripsi_tp: 'menggunakan teorema Pythagoras', teacher_key: 'gurumtk', kelas: 'VIII A' }
];
function buatServer() {
  const server = { saveNilai: [] };
  server.gas = body => {
    switch (body.action) {
      case 'login': { const u = users.find(u => u.username === body.username); return u ? { status: 'ok', user: u } : { status: 'error', message: 'x' }; }
      case 'getAll': return { status: 'ok', data: { users, siswa, tpList, nilai: nilaiAwal(), walas: [] } };
      case 'saveNilai': server.saveNilai.push(body.items); return { status: 'ok', message: 'Tersimpan' };
      default: return { status: 'ok' };
    }
  };
  return server;
}
const { check, selesai } = pemeriksa();
const nilaiSiswa = (ev, nis) => ev(`db.siswa.find(s => s.nis === '${nis}').nilaiMapel['Matematika']?.nilai`);
async function prosesGabung(app, aoa1, aoa2, bobot = '50') {
  const { doc, win } = app;
  const pasang = (id, aoa, nama) => Object.defineProperty(doc.getElementById(id), 'files', { value: [berkasExcel(win, aoa, nama)], configurable: true });
  pasang('file-guru-1', aoa1, 'guru1.xlsx');
  pasang('file-guru-2', aoa2, 'guru2.xlsx');
  doc.getElementById('bobot-guru-1').value = bobot;
  doc.getElementById('form-gabung-nilai').dispatchEvent(new win.Event('submit', { cancelable: true }));
  for (let i = 0; i < 100 && /Membaca/.test(doc.getElementById('hasil-gabung-nilai').textContent); i++) await sleep(20);
  return doc.getElementById('hasil-gabung-nilai');
}
const H = ['NIS', 'Nama Siswa', 'Kelas', 'Mata Pelajaran'];

// 1. Kedua file berisi komponen (mode Komponen & TP).
{
  const srv = buatServer();
  const app = await bukaAplikasi(file, { gas: srv.gas, username: 'gurumtk' });
  const { ev, doc } = app;
  ev(`selectedKelas = 'VIII A'; selectedMapel = 'Matematika'; navigate('input-nilai')`);
  const tombol = [...doc.querySelectorAll('#main-content button')].find(b => /Gabungkan Nilai 2 Guru/.test(b.textContent));
  check(!!tombol, 'Tombol Gabungkan Nilai 2 Guru ada untuk guru mapel');
  tombol.click();
  const dialog = doc.getElementById('modal-gabung-nilai');
  check(dialog.open && /VIII A · Matematika/.test(doc.getElementById('konteks-gabung-nilai').textContent), 'Dialog terbuka dengan konteks kelas & mapel');
  // Kelas berbeda ditolak.
  let hasil = await prosesGabung(app, [[...H, 'Sumatif TP1'], ['7001', 'A', 'VIII B', MTK, 80]], [[...H, 'Sumatif TP1'], ['7001', 'A', 'VIII A', MTK, 80]]);
  check(/kelas atau mata pelajaran berbeda/.test(hasil.textContent), 'File dengan kelas lain ditolak');
  hasil = await prosesGabung(app,
    [[...H, 'Sumatif TP1', 'Sumatif TP2', 'Sumatif Akhir'],
      ['7001', 'ANISA', '8A', MTK, 80, 90, 85], ['7002', 'BUDI', 'VIII-A', MTK, 60, 70, 66], ['7003', 'CITRA', 'VIII A', MTK, 90, '', 80],
      ['7004', 'DODI', 'VIII A', MTK, 75, 75, 75], ['9999', 'X', 'VIII A', MTK, 1, 1, 1], ['7002', 'BUDI', 'VIII A', MTK, 61, 71, 67]],
    [[...H, 'Sumatif TP1', 'Sumatif TP2', 'Sumatif Akhir'],
      ['7001', 'ANISA', 'VIII A', MTK, 70, 81, 75], ['7003', 'CITRA', 'VIII A', MTK, 80, 80, 80], ['7004', 'DODI', 'VIII A', MTK, 85, 85, 85]], '60');
  const teks = hasil.textContent;
  check(/2 dari 4 siswa siap diterapkan ke nilai komponen/.test(teks), 'Pratinjau: 2 dari 4 siswa siap (komponen)');
  check(/NIS 7002 duplikat/.test(teks) && /NIS 9999 tidak ada di kelas ini/.test(teks) && /Sumatif TP2 NIS 7003 kosong/.test(teks) && /BUDI SANTOSO \(7002\) tidak ada di file Guru 2/.test(teks), 'Catatan: duplikat, NIS asing, nilai kosong, tidak ada di file');
  // ANISA: TP1 80*.6+70*.4=76, TP2 90*.6+81*.4=86.4->86, SA 85*.6+75*.4=81 -> NA (rata LM 81 + SA 81)/2 = 81
  const barisA = hasil.querySelector('[data-gabung-nis="7001"]');
  check(barisA && /Sumatif TP1: 76/.test(barisA.textContent) && /Sumatif TP2: 86/.test(barisA.textContent) && /Sumatif Akhir: 81/.test(barisA.textContent) && barisA.children[4].textContent === '81', 'Komponen gabungan ANISA 76/86/81, NA 81');
  check(!!hasil.querySelector('[data-gabung-nis="7004#2"]'), 'NIS 7004 cocok dengan NIS ganda 7004#2 (unik)');
  check(!doc.getElementById('terapkan-gabung-nilai').disabled && !doc.getElementById('unduh-gabung-nilai').disabled, 'Tombol Terapkan & Unduh aktif');
  let tulis;
  app.win.XLSX.writeFile = (wb, nama) => { tulis = { wb, nama }; };
  ev('unduhGabungNilai()');
  const aoa = tulis && app.win.XLSX.utils.sheet_to_json(tulis.wb.Sheets['Nilai Gabungan'], { header: 1 });
  check(tulis && /Nilai_Gabungan_VIII_A_Matematika\.xlsx/.test(tulis.nama) && aoa[0].includes('Sumatif TP1 Guru 1 (60%)') && aoa[1][4] === 81, 'Unduh hasil Excel berisi nilai gabungan');
  app.pesan.length = 0;
  doc.getElementById('terapkan-gabung-nilai').click();
  await sleep(10);
  check(!dialog.open && srv.saveNilai.length === 0, 'Terapkan: dialog tertutup, belum ada simpan ke Sheets');
  const dA = ev(`JSON.stringify(db.siswa.find(s => s.nis === '7001').nilaiMapel['Matematika'])`);
  check(nilaiSiswa(ev, '7001') === 81 && /"sumatifLingkup":\[76,86\]/.test(dA) && /"sumatifAkhir":81/.test(dA), 'ANISA: draf komponen 76/86/81, NA 81');
  check(/"tercapai":\["TP1","TP2"\]/.test(dA), 'Ketercapaian TP ikut dihitung');
  check(nilaiSiswa(ev, '7004#2') === 79 && !(nilaiSiswa(ev, '7002') > 0), 'DODI 79 (75/85 bobot 60:40); BUDI (tidak lengkap) tidak berubah');
  check(ev(`getPenilaianConfig('VIII A', 'Matematika').inputLangsung`) !== true, 'Cara input tetap Komponen & TP');
  check(app.pesan.some(p => /belum tersimpan/.test(p)), 'Pesan: nilai belum tersimpan, tekan Simpan');
  await ev('simpanNilaiKeServer()');
  await sleep(30);
  const it = (srv.saveNilai[0] || []).find(x => x.nis === '7001');
  check(it && it.nilai_akhir === 81, 'Simpan Nilai mengirim nilai gabungan lewat saveNilai');
  check(app.galat.length === 0, 'Tanpa galat jsdom (1)');
  app.dom.window.close();
}

// 2. Kedua file berisi Nilai Akhir -> Nilai Akhir Langsung.
{
  const srv = buatServer();
  const app = await bukaAplikasi(file, { gas: srv.gas, username: 'gurumtk' });
  const { ev, doc } = app;
  ev(`selectedKelas = 'VIII A'; selectedMapel = 'Matematika'; navigate('input-nilai')`);
  ev('bukaGabungNilai()');
  const hasil = await prosesGabung(app,
    [[...H, 'Nilai Akhir'], ['7001', 'A', 'VIII A', 'matematika', 80], ['7002', 'B', 'VIII A', MTK, 71], ['7003', 'C', 'VIII A', MTK, 90], ['7004', 'D', 'VIII A', MTK, 'abc']],
    [[...H, 'Nilai Akhir'], ['7001', 'A', 'VIII A', MTK, 91], ['7002', 'B', 'VIII A', MTK, 70], ['7003', 'C', 'VIII A', MTK, 90], ['7004', 'D', 'VIII A', MTK, 80]]);
  check(/3 dari 4 siswa siap diterapkan sebagai Nilai Akhir Langsung/.test(hasil.textContent) && /harus berupa angka/.test(hasil.textContent), 'Pratinjau Nilai Akhir: 3 siap, isi bukan angka dicatat');
  check(hasil.querySelector('[data-gabung-nis="7001"]').children[3].textContent === '86', 'Nilai akhir gabungan 80/91 bobot 50 = 86 (dibulatkan)');
  doc.getElementById('terapkan-gabung-nilai').click();
  await sleep(10);
  check(ev(`getPenilaianConfig('VIII A', 'Matematika').inputLangsung`) === true && doc.getElementById('cara-input-nilai').value === 'langsung', 'Cara input berganti ke Nilai Akhir Langsung');
  check(nilaiSiswa(ev, '7001') === 86 && nilaiSiswa(ev, '7002') === 71 && nilaiSiswa(ev, '7003') === 90, 'Draf nilai akhir 86, 71, 90');
  check(ev(`db.siswa.find(s => s.nis === '7001').nilaiMapel['Matematika'].deskripsi`) === 'Deskripsi lama.', 'Deskripsi tersimpan dipertahankan');
  check(srv.saveNilai.length === 0, 'Belum ada simpan ke Sheets');
  check(app.galat.length === 0, 'Tanpa galat jsdom (2)');
  app.dom.window.close();
}

// 3. Wali kelas (lihat saja) tidak mendapat tombol.
{
  const srv = buatServer();
  const app = await bukaAplikasi(file, { gas: srv.gas, username: 'walas8a' });
  const { ev, doc } = app;
  ev(`selectedKelas = 'VIII A'; selectedMapel = 'Matematika'; navigate('input-nilai')`);
  check(![...doc.querySelectorAll('#main-content button')].some(b => /Gabungkan Nilai 2 Guru/.test(b.textContent)), 'Wali kelas (lihat saja): tombol tidak tampil');
  ev('bukaGabungNilai()');
  check(!doc.getElementById('modal-gabung-nilai').open, 'Wali kelas: dialog tidak bisa dibuka');
  app.dom.window.close();
}
selesai();
