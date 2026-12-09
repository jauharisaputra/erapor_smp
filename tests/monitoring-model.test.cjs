const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const script = html.slice(html.indexOf('<script>') + '<script>'.length, html.lastIndexOf('</script>'));

function sourceBetween(start, end) {
  const first = script.indexOf(start);
  const last = script.indexOf(end, first + start.length);
  assert.ok(first >= 0 && last > first);
  return script.slice(first, last);
}

function fixture(role, loginUsername = 'demo-walas') {
  const siswa = [
    { kelas: 'VII A', nilaiMapel: { Matematika: { nilai: '80' }, 'Bahasa Mandarin': { nilai: 0 } } },
    { kelas: 'VII A', nilaiMapel: { Matematika: { nilai: 0, formatif: [75] } } },
    { kelas: 'VII B', nilaiMapel: { Matematika: { nilai: 90 } } },
    { kelas: 'VIII A', nilaiMapel: {} }
  ];
  const users = [
    { username: 'demo-matematika', nama: 'Guru Simulasi A', role: 'guru', ampu: 'Matematika: 7-A, VII B; Matematika: VII A' },
    { username: 'demo-walas', nama: 'Guru Simulasi B', role: 'walas', ampu: 'Wali Kelas VII A | Muatan Lokal: VII A' },
    { username: 'demo-selesai', nama: 'Guru Simulasi C', role: 'guru', ampu: 'Guru Matematika VII B' },
    { username: 'demo-tanpa-ampu', nama: 'Guru Simulasi D', role: 'guru', ampu: 'Guru Mata Pelajaran' }
  ];
  const db = { siswa, users };
  const context = vm.createContext({
    db,
    currentUser: role ? { role, loginUsername, semester: 'Semester Simulasi' } : null
  });
  vm.runInContext(
    sourceBetween('const MAPEL_WAJIB =', '// Pendidikan Agama dicetak') +
    sourceBetween('function normalKelas(', 'function bolehKelasWalas(') +
    sourceBetween('function getDaftarKelas(', 'function getFilteredSiswa(') +
    sourceBetween('const statusMonitoring =', '// ==================== VIEW 1: DASHBOARD'),
    context
  );
  return { context, db };
}

function snapshot(context) {
  return JSON.parse(vm.runInContext('JSON.stringify(dataMonitoringNilai())', context));
}

test('Skrip HTML valid', () => {
  assert.doesNotThrow(() => new vm.Script(script));
});

test('Admin melihat semua kelas, guru dihitung sekali, dan nol berarti belum terisi', () => {
  const { context, db } = fixture('admin');
  const before = JSON.stringify(db);
  const { guru, ringkasan, kelasTanpaPenugasan } = snapshot(context);
  assert.deepEqual(ringkasan, { belum: 1, proses: 1, selesai: 1, perluVerifikasi: 1 });
  assert.deepEqual(kelasTanpaPenugasan, ['VIII A']);
  assert.deepEqual(guru[1].tugas, [
    { kelas: 'VII A', mapel: 'Matematika', total: 2, terisi: 1, belumTerisi: 1, status: 'proses' },
    { kelas: 'VII B', mapel: 'Matematika', total: 1, terisi: 1, belumTerisi: 0, status: 'selesai' }
  ]);
  assert.equal(guru[0].tugas[0].mapel, 'Bahasa Mandarin');
  assert.equal(JSON.stringify(db), before);
});

test('Wali kelas hanya menghitung dan mengingatkan penugasan rombel tanggung jawabnya', () => {
  const { context } = fixture('walas');
  const { guru, ringkasan } = snapshot(context);
  assert.deepEqual(ringkasan, { belum: 1, proses: 1, selesai: 0, perluVerifikasi: 0 });
  assert.equal(guru.length, 2);
  assert.ok(guru.every(g => g.tugas.every(t => t.kelas === 'VII A')));
  const pesan = vm.runInContext('pesanReminderMonitoring(dataMonitoringNilai().guru[1])', context);
  assert.match(pesan, /Matematika — VII A: 1 dari 2 nilai belum terisi/);
  assert.doesNotMatch(pesan, /VII B|demo-|password|\b80\b/);
});

test('Guru, pengguna keluar, dan wali tanpa rombel tidak mendapat data monitoring', () => {
  for (const [role, username] of [['guru'], [null], ['walas', 'tidak-ada']]) {
    const { context } = fixture(role, username);
    assert.deepEqual(snapshot(context), {
      guru: [], ringkasan: { belum: 0, proses: 0, selesai: 0, perluVerifikasi: 0 }, kelasTanpaPenugasan: []
    });
  }
});

test('Cakupan semua kelas harus disebut eksplisit dan reminder hanya untuk nilai kurang', () => {
  const { context, db } = fixture('admin');
  db.users = [{ nama: 'Guru Simulasi', role: 'guru', ampu: 'Matematika: semua kelas; Bahasa Inggris' }];
  const { guru } = snapshot(context);
  assert.deepEqual(guru[0].tugas.map(t => [t.kelas, t.mapel]), [
    ['VII A', 'Matematika'], ['VII B', 'Matematika'], ['VIII A', 'Matematika']
  ]);
  const pesan = vm.runInContext('pesanReminderMonitoring(dataMonitoringNilai().guru[0])', context);
  assert.match(pesan, /VIII A: 1 dari 1/);
  assert.doesNotMatch(pesan, /VII B/);
});

test('Guru dengan penugasan parsial dan nilai lengkap pada satu mapel perlu verifikasi', () => {
  const { context, db } = fixture('admin');
  db.users = [{ nama: 'Guru Simulasi', role: 'guru', ampu: 'Matematika: VII B; Bahasa Inggris' }];
  const { guru, ringkasan } = snapshot(context);
  assert.deepEqual(ringkasan, { belum: 0, proses: 0, selesai: 0, perluVerifikasi: 1 });
  assert.equal(guru[0].perluVerifikasi, true);
  assert.deepEqual(guru[0].tugas.map(t => [t.kelas, t.mapel, t.status]), [['VII B', 'Matematika', 'selesai']]);
  assert.equal(vm.runInContext('pesanReminderMonitoring(dataMonitoringNilai().guru[0])', context), '');
});

test('Kelas tidak dikenal, daftar campuran, dan kode rombel ganda tidak ditebak', () => {
  const { context, db } = fixture('admin');
  db.siswa.push({ kelas: '7-A', nilaiMapel: {} });
  db.users = [
    { nama: 'Kode Ganda', role: 'guru', ampu: 'Matematika: VII A' },
    { nama: 'Daftar Campuran', role: 'guru', ampu: 'Matematika: VII B, C' },
    { nama: 'Tingkat Saja', role: 'guru', ampu: 'Matematika: VIII' }
  ];
  const { guru, ringkasan } = snapshot(context);
  assert.deepEqual(guru, []);
  assert.equal(ringkasan.perluVerifikasi, 3);
});

test('Ampu wali harus menyatakan satu rombel utuh dan cocok dengan data', () => {
  const { context, db } = fixture('walas');
  const akun = db.users.find(u => u.role === 'walas');
  const kelas = () => JSON.parse(vm.runInContext('JSON.stringify(kelasWalasDiizinkan())', context));
  akun.ampu = 'Wali Kelas 7-A | Matematika: VII B';
  assert.deepEqual(kelas(), ['VII A']);
  akun.ampu = 'Bukan Wali Kelas VII B; Wali Kelas VII A atau VII B';
  assert.deepEqual(kelas(), []);
  akun.ampu = 'Wali Kelas VII A';
  db.siswa.push({ kelas: '7-A' });
  assert.deepEqual(kelas(), []);
});
