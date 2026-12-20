// Uji: tombol "Buat Catatan Otomatis" di menu Absensi, Ekskul & Kenaikan (wali kelas), diporting dari e-Rapor SMK.
// Catatan disusun dari nilai mapel, KKM (pengaturan guru mapel), ketidakhadiran, dan ekskul + predikat;
// tanpa PKL; BK tidak dihitung; bervariasi antarsiswa; catatan yang sudah ditulis tidak tertimpa kecuali
// "Timpa semua" dikonfirmasi; hasil belum tersimpan sampai Simpan Data Wali Kelas. Data siswa adalah data contoh.
// Jalankan: node tests/catatan-walas-otomatis.mjs [index.html]   (butuh jsdom)
import { createHash } from 'node:crypto';
import { bukaAplikasi, pemeriksa, sleep } from './lib-smp.mjs';
const file = process.argv[2] || new URL('../index.html', import.meta.url).pathname;
const M = { agama: 'Pendidikan Agama dan Budi Pekerti', pp: 'Pendidikan Pancasila', bindo: 'Bahasa Indonesia',
  mtk: 'Matematika', ipa: 'Ilmu Pengetahuan Alam', bing: 'Bahasa Inggris' };
const BK = 'Bimbingan dan Konseling';
const users = [
  { username: 'walas8a', password: 'x', nama: 'Wali VIII A', role: 'walas', ampu: 'Wali Kelas VIII A' },
  { username: 'gurumtk', password: 'x', nama: 'Guru MTK', role: 'guru', ampu: 'Matematika' },
  { username: 'admin', password: 'x', nama: 'Admin', role: 'admin', ampu: '' }
];
const siswa = [
  { nis: '9001', nama: 'ANISA PUTRI' }, { nis: '9002', nama: 'M. RIZKI PRATAMA' }, { nis: '9003', nama: 'CITRA LESTARI' },
  { nis: '9004', nama: 'DODI SAPUTRA' }, { nis: '9005', nama: 'EKA WULANDARI' }, { nis: '9006', nama: 'FARHAN MAULANA' },
].map(s => ({ ...s, nisn: '', kelas: 'VIII A' }));
for (let i = 0; i < 24; i++) siswa.push({ nis: String(9100 + i), nisn: '', nama: `SISWA CONTOH ${String.fromCharCode(65 + i)}`, kelas: 'VIII A' });
siswa.push({ nis: '9900', nisn: '', nama: 'SISWA KELAS LAIN', kelas: 'VIII B' });
// KKM Matematika 80 dari pengaturan guru mapel (pengaturanGuru di komponen_json), mapel lain memakai kktp 75.
const idGuru = createHash('sha256').update('erapor-smp/gurumtk').digest('hex');
const komponen = (mapel, nis) => JSON.stringify({ formatif: [], sumatifLingkup: [], sumatifAkhir: 0, kktp: 75,
  ...(mapel === M.mtk ? { pengaturanGuru: { [`${idGuru}/2026/2027 Ganjil`]: { revisi: 5, disimpanPada: 1000, config: { kkm: 80, jumlahTp: 2, jumlahFormatif: 0, pakaiSumatifAkhir: false, useBobot: false, bobotFormatif: 0, bobotSumatifLm: 0, bobotSumatifAkhir: 0 } } } } : {}) });
const nilaiRow = (nis, mapel, na) => ({ nis, mapel, nilai_akhir: na, tp_tercapai: '', tp_bimbingan: '', deskripsi: '', komponen_json: komponen(mapel, nis) });
const isiNilai = (nis, arr) => Object.values(M).map((m, i) => nilaiRow(nis, m, arr[i]));
const nilai = [
  ...isiNilai('9001', [94, 92, 95, 93, 91, 96]),   // istimewa
  ...isiNilai('9002', [72, 70, 68, 52, 60, 74]),   // perlu: semua di bawah KKM, terendah MTK 52 & IPA 60
  ...isiNilai('9003', [84, 82, 86, 78, 83, 88]),   // baik; MTK 78 < KKM 80 guru mapel
  ...isiNilai('9004', [80, 79, 81, 82, 90, 77]),   // baik, IPA menonjol
  ...isiNilai('9005', [86, 87, 85, 88, 84, 89]),   // tulisan wali kelas sudah ada
  nilaiRow('9001', BK, 40),                         // BK tidak dihitung
  // 9006 belum punya nilai tersimpan
];
for (let i = 0; i < 24; i++) nilai.push(...isiNilai(String(9100 + i), Object.values(M).map((_, j) => 65 + ((i * 7 + j * 5) % 31))));
const walas = [
  { nis: '9001', sakit: 0, izin: 0, alpa: 0, ekskul_nama: 'Paskibra', ekskul_ket: 'Sangat Baik', ekskul_json: '', catatan: '' },
  { nis: '9002', sakit: 1, izin: 2, alpa: 4, ekskul_nama: '-', ekskul_ket: '-', ekskul_json: '', catatan: '' },
  { nis: '9003', sakit: 5, izin: 0, alpa: 0, ekskul_nama: 'Pramuka | Futsal', ekskul_ket: 'Baik | Cukup', ekskul_json: '', catatan: '-' },
  { nis: '9004', sakit: 0, izin: 1, alpa: 0, ekskul_nama: 'Futsal', ekskul_ket: 'Cukup', ekskul_json: '', catatan: 'Tetap semangat belajar dan jaga kedisiplinan.' },
  { nis: '9005', sakit: 0, izin: 0, alpa: 0, ekskul_nama: 'PMR', ekskul_ket: 'B', ekskul_json: '', catatan: 'Catatan tulisan wali kelas sendiri.' },
  { nis: '9006', sakit: 0, izin: 0, alpa: 1, ekskul_nama: 'Pramuka', ekskul_ket: 'Baik', ekskul_json: '', catatan: '' },
];
for (let i = 0; i < 24; i++) walas.push({ nis: String(9100 + i), sakit: i % 5, izin: (i * 3) % 6, alpa: i % 7 === 0 ? 2 : 0,
  ekskul_nama: i % 3 ? ['Pramuka', 'Futsal', 'PMR', 'Seni Tari'][i % 4] : '-', ekskul_ket: ['A', 'Baik', 'Cukup', 'Sangat Baik'][i % 4], ekskul_json: '', catatan: '' });
const server = { saveWalas: null, saveNilai: 0 };
function gas(body) {
  switch (body.action) {
    case 'login': { const u = users.find(u => u.username === body.username); return u ? { status: 'ok', user: u } : { status: 'error', message: 'x' }; }
    case 'getAll': return { status: 'ok', data: { users, siswa, tpList: [], nilai, walas } };
    case 'saveWalas': server.saveWalas = body.items; return { status: 'ok', message: 'ok' };
    case 'saveNilai': server.saveNilai++; return { status: 'ok' };
    default: return { status: 'ok' };
  }
}
let jawab = true; const konfirmasi = [];
const app = await bukaAplikasi(file, { gas, username: 'walas8a', confirm: m => { konfirmasi.push(m); return jawab; } });
const { doc, ev, win } = app;
const { check, selesai } = pemeriksa();
const catatan = nis => ev(`db.siswa.find(s => s.nis === '${nis}').catatanWalas`);

check(!doc.getElementById('app-screen').classList.contains('hidden') && ev('db.siswa.length') === 31, 'Login wali kelas & data contoh termuat');
check(ev(`namaSapaanSiswa('M. RIZKI PRATAMA')`) === 'Rizki' && ev(`namaSapaanSiswa('MUHAMMAD FARHAN')`) === 'Farhan' && ev(`namaSapaanSiswa('ANISA PUTRI')`) === 'Anisa', 'Nama sapaan wajar');
check(ev(`kkmCatatanMapel(db.siswa.find(s => s.nis === '9003'), 'Matematika', db.siswa.find(s => s.nis === '9003').nilaiMapel['Matematika'])`) === 80, 'KKM Matematika dari pengaturan guru mapel (80)');
check(ev(`profilCatatanSiswa(db.siswa.find(s => s.nis === '9001')).jumlahMapel`) === 6, 'BK tidak dihitung dalam profil nilai');

ev(`navigate('walas-input')`);
const tombol = [...doc.querySelectorAll('#main-content button')].find(b => /Buat Catatan Otomatis/.test(b.textContent));
check(!!tombol, 'Tombol "Buat Catatan Otomatis" ada');
check(!/PKL|Praktik Kerja/.test(doc.getElementById('main-content').innerHTML), 'Tidak ada PKL di halaman wali kelas SMP');
tombol.click();
const modal = doc.getElementById('modal-catatan-otomatis');
check(!!modal && /Isi yang masih kosong saja<\/b> \(29 siswa\)/.test(modal.innerHTML), 'Dialog: 29 kosong (termasuk "-" dan kalimat bawaan), 1 sudah ditulis');
check(!/PKL/.test(modal.innerHTML), 'Dialog tidak menyebut PKL');
check(modal.querySelector('input[value=kosong]').checked, 'Pilihan bawaan: isi yang kosong saja');
[...modal.querySelectorAll('button')].find(b => /Buat Catatan/.test(b.textContent)).click();
check(!doc.getElementById('modal-catatan-otomatis'), 'Dialog tertutup');
check(catatan('9005') === 'Catatan tulisan wali kelas sendiri.', 'Catatan yang sudah ditulis tidak tertimpa');
check(server.saveWalas === null, 'Belum ada yang tersimpan ke Sheets sebelum tombol Simpan');
check(catatan('9900') === 'Tetap semangat belajar dan jaga kedisiplinan.' || !catatan('9900') || catatan('9900') === '', 'Siswa kelas lain tidak tersentuh');
check(/29 siswa/.test(doc.getElementById('info-catatan-otomatis')?.textContent || ''), 'Pemberitahuan jumlah catatan dibuat tampil');

const semua = siswa.filter(s => s.kelas === 'VIII A').map(s => s.nis).filter(n => n !== '9005').map(n => catatan(n));
check(semua.every(t => t && !/[{}]|undefined|NaN/.test(t)), 'Tidak ada sisa placeholder / undefined');
check(semua.every(t => t.length <= 520 && t.length >= 120), `Panjang catatan wajar (${Math.min(...semua.map(t => t.length))}–${Math.max(...semua.map(t => t.length))} karakter)`);
check(new Set(semua).size === semua.length, 'Semua catatan berbeda');
const pembuka = new Set(semua.map(t => t.split(/[.!]/)[0].replace(/Ananda \w+|\d+([.,]\d+)?/g, '')));
check(pembuka.size >= 8, `Kalimat pembuka bervariasi (${pembuka.size} bentuk)`);
check(!/bodoh|malas|nakal|buruk|PKL|SMK/i.test(semua.join(' ')), 'Tanpa kata merendahkan, tanpa PKL/SMK');

const a = catatan('9001'), r = catatan('9002'), c = catatan('9003'), d = catatan('9004'), f = catatan('9006');
check(/Anisa/.test(a) && /istimewa|membanggakan|Luar biasa/i.test(a) && /Paskibra/.test(a), 'Siswa istimewa: pujian + Paskibra (BK 40 tidak menurunkan)');
check(/Rizki/.test(r) && /Matematika/.test(r) && /Ilmu Pengetahuan Alam/.test(r) && /4 hari/.test(r) && /orang tua/i.test(r), 'Siswa perlu bimbingan: mapel di bawah KKM, 4 hari alpa, ajakan orang tua');
check(/ekstrakurikuler/i.test(r), 'Siswa tanpa ekskul diajak ikut ekstrakurikuler');
check(/sakit/.test(c) && /5 hari/.test(c) && /Pramuka dan Futsal/.test(c) && /Matematika/.test(c), 'Siswa sering sakit: 5 hari sakit, Pramuka dan Futsal, MTK 78 < KKM 80');
check(!/Tetap semangat belajar dan jaga kedisiplinan\.$/.test(d) && /Ilmu Pengetahuan Alam/.test(d), 'Kalimat bawaan diganti; mapel terkuat IPA disebut');
check(/Farhan/.test(f) && !/rata-rata|mata pelajaran/i.test(f.split('.')[0]) && /tanpa keterangan/.test(f), 'Siswa tanpa nilai: tanpa penilaian mapel, alpa disebut');
check(/1 siswa belum punya nilai/.test(doc.getElementById('info-catatan-otomatis').textContent), 'Pemberitahuan menyebut siswa tanpa nilai');

const ta = [...doc.querySelectorAll('#main-content textarea')][0];
check(ta.value === a && ta.className.includes('bg-violet-50'), 'Kotak catatan menampilkan hasil, ditandai ungu');
ta.value = a + ' Tambahan dari wali kelas.'; ta.dispatchEvent(new win.Event('change'));
check(catatan('9001').endsWith('Tambahan dari wali kelas.'), 'Hasil bisa diedit');

ev(`bukaCatatanOtomatis()`);
check(doc.querySelector('#modal-catatan-otomatis input[value=kosong]').disabled && doc.querySelector('#modal-catatan-otomatis input[value=semua]').checked, 'Semua sudah terisi: pilihan kosong nonaktif');
jawab = false; konfirmasi.length = 0;
ev(`jalankanCatatanOtomatis()`);
check(konfirmasi.length === 1 && catatan('9005') === 'Catatan tulisan wali kelas sendiri.', 'Timpa semua dibatalkan: tidak ada yang berubah');
jawab = true;
const sebelum = catatan('9003');
ev(`jalankanCatatanOtomatis()`);
check(catatan('9005') !== 'Catatan tulisan wali kelas sendiri.' && /PMR/.test(catatan('9005')), 'Timpa semua setelah konfirmasi mengganti catatan');
check(catatan('9003') !== sebelum, 'Putaran berikutnya memberi variasi kalimat lain');

const satu = catatan('9002');
ev(`buatUlangCatatanSiswa('9002')`);
check(catatan('9002') !== satu && /Matematika/.test(catatan('9002')), 'Buat ulang otomatis satu siswa');

await ev(`simpanWalasKeServer()`); await sleep(100);
const kirim = server.saveWalas || [];
check(kirim.length === 30 && kirim.find(x => x.nis === '9002').catatan === catatan('9002'), 'Simpan Data Wali Kelas mengirim catatan (30 siswa VIII A)');
check(!doc.getElementById('info-catatan-otomatis') && ![...doc.querySelectorAll('#main-content textarea')].some(t => t.className.includes('bg-violet-50')), 'Setelah tersimpan, tanda ungu hilang');
check(server.saveNilai === 0, 'Tidak ada nilai yang dikirim');

// Akun guru mapel tidak boleh memakai fitur wali kelas.
const guru = await bukaAplikasi(file, { gas, username: 'gurumtk' });
guru.ev(`selectedKelas = 'VIII A'`);
const hasilGuru = guru.ev(`JSON.stringify(buatCatatanWalasKelas('semua'))`);
check(JSON.parse(hasilGuru).dibuat === 0, 'Akun guru mapel tidak bisa membuat catatan wali kelas');
check(!app.galat.length && !guru.galat.length, 'Tanpa galat skrip' + (app.galat.length ? ': ' + app.galat[0] : ''));

if (process.env.TAMPIL) for (const n of ['9001', '9002', '9003', '9006']) console.log(`\n[${n}] ${catatan(n)}`);
selesai();
