// Uji: Impor Absensi (Excel/CSV) di menu wali kelas, diporting dari e-Rapor SMK.
// Hasil impor hanya mengisi kolom ketidakhadiran; baru tersimpan ke Sheets setelah Simpan Data Wali Kelas.
// Jalankan: node tests/impor-absensi.mjs [index.html]   (butuh jsdom dan xlsx)
import { bukaAplikasi, pemeriksa, sleep, berkasExcel } from './lib-smp.mjs';
const file = process.argv[2] || new URL('../index.html', import.meta.url).pathname;
const users = [
  { username: 'walas7a', password: 'x', nama: 'Wali VII A', role: 'walas', ampu: 'Wali Kelas VII A' },
  { username: 'guru', password: 'x', nama: 'Guru', role: 'guru', ampu: 'IPA' }
];
const siswa = [
  { nis: '7001', nama: 'ANDI WIJAYA', kelas: 'VII A' }, { nis: '7002', nama: 'BUNGA CITRA', kelas: 'VII A' },
  { nis: '7003', nama: 'CANDRA KUSUMA', kelas: 'VII A' }, { nis: '7004', nama: 'DEWI LESTARI', kelas: 'VII A' },
  { nis: '7005#2', nama: 'EKO PRASETYO', kelas: 'VII A' }, { nis: '7101', nama: 'FAJAR KELAS B', kelas: 'VII B' }
].map(s => ({ ...s, nisn: '' }));
const walas = [{ nis: '7004', sakit: 3, izin: 1, alpa: 0, ekskul_nama: '-', ekskul_ket: '-', ekskul_json: '', catatan: '' }];
const server = { saveWalas: null };
function gas(body) {
  switch (body.action) {
    case 'login': { const u = users.find(u => u.username === body.username); return u ? { status: 'ok', user: u } : { status: 'error' }; }
    case 'getAll': return { status: 'ok', data: { users, siswa, tpList: [], nilai: [], walas } };
    case 'saveWalas': server.saveWalas = body.items; return { status: 'ok', message: 'ok' };
    default: return { status: 'ok' };
  }
}
let jawab = true;
const app = await bukaAplikasi(file, { gas, username: 'walas7a', confirm: () => jawab });
const { doc, ev, win, pesan } = app;
const { check, selesai } = pemeriksa();
const absen = nis => JSON.stringify(ev(`(s => [s.absensi.sakit, s.absensi.izin, s.absensi.alpa])(db.siswa.find(s => s.nis === '${nis}'))`));
const impor = async f => { ev('handleImportAbsensi')({ target: { files: [f], value: 'x' } }); await sleep(150); };

ev(`navigate('walas-input')`);
const tombol = [...doc.querySelectorAll('#main-content button')].find(b => /Impor Absensi/.test(b.textContent));
check(!!tombol && !!doc.getElementById('absensi-file-input'), 'Tombol Impor Absensi (Excel/CSV) dan input file ada');

// Header di baris ke-3 (judul di atasnya), kolom A/S/I, NIS opsional; nama dipakai bila NIS kosong.
await impor(berkasExcel(win, [
  ['REKAP ABSENSI KELAS VII A'], [],
  ['No', 'NIS', 'Nama Siswa', 'S', 'I', 'A'],
  [1, '7001', 'Andi Wijaya', 2, 0, 1],
  [2, '', 'bunga  citra', '-', 3, ''],
  [3, '7005', 'EKO PRASETYO', '4 hari', 0, 0],
  [4, '7101', 'FAJAR KELAS B', 9, 9, 9],
  [5, '', 'ORANG ASING', 1, 1, 1]
]));
const konfirmasi = pesan.at(-1);
check(/3 siswa akan diperbarui/.test(konfirmasi) && /2 nama di file TIDAK cocok/.test(konfirmasi) && /FAJAR KELAS B/.test(konfirmasi), 'Konfirmasi: 3 cocok, 2 dilewati (kelas lain & tidak dikenal)');
check(/2 siswa kelas ini tidak ada di file/.test(konfirmasi) && /Simpan Data Wali Kelas/.test(konfirmasi), 'Konfirmasi menyebut siswa yang tidak diubah dan perlu Simpan');
check(absen('7001') === '[2,0,1]' && absen('7002') === '[0,3,0]' && absen('7005#2') === '[4,0,0]', 'Absensi terisi (NIS, nama, NIS ganda #2, strip/kosong = 0)');
check(absen('7004') === '[3,1,0]' && absen('7003') === '[0,0,0]', 'Siswa yang tidak ada di file tidak berubah');
check(absen('7101') === '[0,0,0]', 'Siswa kelas lain tidak tersentuh');
check(server.saveWalas === null, 'Belum tersimpan ke Sheets');
check(/3 siswa/.test(doc.getElementById('info-impor-absensi')?.textContent || '') && /belum tersimpan/.test(doc.getElementById('info-impor-absensi').textContent), 'Pemberitahuan: belum tersimpan');
const isian = [...doc.querySelectorAll('#main-content tbody tr')][0].querySelectorAll('input[inputmode=numeric]');
check([...isian].map(i => i.value).join(',') === '2,-,1', 'Kolom isian menampilkan hasil impor (0 sebagai strip)');

await ev(`simpanWalasKeServer()`); await sleep(100);
const kirim = server.saveWalas || [];
check(kirim.length === 5 && kirim.find(x => x.nis === '7001').alpa === 1 && kirim.find(x => x.nis === '7002').izin === 3, 'Simpan Data Wali Kelas mengirim hasil impor');
check(!doc.getElementById('info-impor-absensi'), 'Pemberitahuan hilang setelah tersimpan');

// CSV dengan header alpa/alfa + dibatalkan
server.saveWalas = null; jawab = false;
await impor(berkasExcel(win, [['nis', 'nama', 'sakit', 'izin', 'alfa'], ['7003', 'CANDRA KUSUMA', 5, 5, 5]], 'absen.csv'));
check(absen('7003') === '[0,0,0]', 'Impor dibatalkan: tidak ada perubahan');
jawab = true;
await impor(berkasExcel(win, [['nis', 'nama', 'sakit', 'izin', 'alfa'], ['7003', 'CANDRA KUSUMA', 5, 1, 2]], 'absen.csv'));
check(absen('7003') === '[5,1,2]' && server.saveWalas === null, 'CSV dengan kolom "alfa" terbaca, belum tersimpan');

const n = pesan.length;
await impor(berkasExcel(win, [['nis', 'nama', 'hadir'], ['7003', 'X', 1]]));
check(/Kolom tidak dikenali/.test(pesan.slice(n).join('\n')), 'File tanpa kolom absensi ditolak dengan pesan');

// Akun guru mapel tidak bisa impor absensi
const guru = await bukaAplikasi(file, { gas, username: 'guru' });
guru.ev(`selectedKelas = 'VII A'; currentTab = 'walas-input'`);
guru.ev('handleImportAbsensi')({ target: { files: [berkasExcel(guru.win, [['nama', 'sakit', 'izin', 'alpa'], ['ANDI WIJAYA', 7, 7, 7]])], value: '' } });
await sleep(150);
check(guru.ev(`db.siswa.find(s => s.nis === '7001').absensi.sakit`) === 0, 'Akun guru mapel tidak bisa mengimpor absensi');
check(!app.galat.length && !guru.galat.length, 'Tanpa galat skrip' + (app.galat[0] ? ': ' + app.galat[0] : ''));
selesai();
