const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = path.join(__dirname, '../security/apps-script');
const code = new vm.Script(readFileSync(path.join(source, 'Code.gs'), 'utf8'));
const lab = readFileSync(path.join(source, 'Lab.html'), 'utf8');

function fixture() {
  let email = '';
  const reads = [];
  const writes = [];
  const accounts = [
    { email: 'admin@test.invalid', role: 'admin', displayName: 'Admin Simulasi', active: true },
    { email: 'guru@test.invalid', role: 'guru', displayName: 'Guru Simulasi', active: true,
      teaching: [{ classId: 'VII-A', subjectId: 'MTK' }] },
    { email: 'wali@test.invalid', role: 'walas', displayName: 'Wali Simulasi', active: true,
      homerooms: ['VII-A'], teaching: [{ classId: 'VII-B', subjectId: 'MTK' }] },
    { email: 'off@test.invalid', role: 'admin', displayName: 'Akun Simulasi Nonaktif', active: false }
  ];
  const store = new Map(Object.entries({
    ERAPOR_TEST_ENABLED: 'true',
    ERAPOR_TEST_DOMAIN: 'test.invalid',
    ERAPOR_TEST_ACCOUNTS: JSON.stringify(accounts),
    ERAPOR_TEST_CLASSES: JSON.stringify([
      { id: 'VII-A', subjects: ['MTK', 'IPA'] },
      { id: 'VII-B', subjects: ['MTK', 'IPA'] }
    ]),
    ERAPOR_TEST_STUDENTS: JSON.stringify([
      { id: 'SIM-A', name: 'Siswa Simulasi A', classId: 'VII-A', extra: 'fixture-internal' },
      { id: 'SIM-B', name: 'Siswa Simulasi B', classId: 'VII-B', extra: 'fixture-internal' }
    ]),
    ERAPOR_TEST_GRADES: JSON.stringify([
      { studentId: 'SIM-A', subjectId: 'MTK', score: 71 },
      { studentId: 'SIM-A', subjectId: 'IPA', score: 79 },
      { studentId: 'SIM-B', subjectId: 'MTK', score: 82 }
    ])
  }));
  const platform = {
    PropertiesService: { getScriptProperties: () => ({
      getProperty(key) { reads.push(key); return store.get(key); },
      setProperty(key, value) { writes.push(key); store.set(key, value); }
    }) },
    Session: { getActiveUser: () => ({ getEmail: () => email }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    HtmlService: { createHtmlOutputFromFile: file => ({ setTitle: () => {
      assert.equal(file, 'Lab');
      return lab;
    } }) }
  };
  const context = vm.createContext(platform);
  code.runInContext(context);
  const api = (action, req = {}) => JSON.parse(JSON.stringify(context.eraporApi(action, req)));
  return { store, reads, writes, context, platform, api, as: account => { email = account; } };
}

const grades = (classId, subjectId) => ({ view: 'grades', classId, subjectId });
const report = classId => ({ view: 'report', classId });
const item = (studentId, subjectId, score) => ({ studentId, subjectId, score });
const denied = code => ({ ok: false, code });

test('Halaman GET berisi shell dan pengguna tanpa identitas tidak membaca akun atau nilai', () => {
  const f = fixture();
  assert.equal(f.context.doGet({ parameter: { action: 'getAll' } }), lab);
  assert.doesNotMatch(lab, /SIM-A|Siswa Simulasi A|test\.invalid/);
  for (const req of [{ view: 'accounts' }, grades('VII-A', 'MTK'), report('VII-A')]) {
    assert.deepEqual(f.api('getAll', req), denied('UNAUTHENTICATED'));
  }
  assert.deepEqual(f.api('saveNilai', { items: [item('SIM-A', 'MTK', 90)] }), denied('UNAUTHENTICATED'));
  assert.deepEqual([...new Set(f.reads)], ['ERAPOR_TEST_ENABLED']);
  assert.deepEqual(f.writes, []);
});

test('Identitas belum terdaftar, nonaktif, dan konfigurasi uji yang dinonaktifkan ditolak', () => {
  const f = fixture();
  for (const email of ['unknown@test.invalid', 'off@test.invalid', 'admin@outside.invalid']) {
    f.as(email);
    assert.deepEqual(f.api('session'), denied('FORBIDDEN'));
  }
  f.store.delete('ERAPOR_TEST_ENABLED');
  f.as('admin@test.invalid');
  assert.deepEqual(f.api('getAll', report('VII-A')), denied('DISABLED'));
});

test('Admin dapat membaca semua kelas satu per satu dan hanya mendapat proyeksi akun', () => {
  const f = fixture();
  f.as('admin@test.invalid');
  assert.deepEqual(f.api('session'), { ok: true, data: { role: 'admin' } });
  for (const [kelas, id] of [['VII-A', 'SIM-A'], ['VII-B', 'SIM-B']]) {
    const { data } = f.api('getAll', report(kelas));
    assert.deepEqual(data.students.map(s => s.id), [id]);
    assert.ok(data.grades.every(g => g.studentId === id));
    assert.ok(data.students.every(s => !Object.hasOwn(s, 'extra')));
  }
  const { data } = f.api('getAll', { view: 'accounts' });
  assert.ok(data.length > 0);
  assert.ok(data.every(a => Object.keys(a).join(',') === 'displayName,role,active'));
  assert.deepEqual(f.api('getAll'), denied('INVALID_REQUEST'));
});

test('Guru hanya mendapat rombel dan mapel penugasannya', () => {
  const f = fixture();
  f.as('guru@test.invalid');
  const { data } = f.api('getAll', grades('VII-A', 'MTK'));
  assert.deepEqual(data.grades, [item('SIM-A', 'MTK', 71)]);
  for (const req of [report('VII-A'), grades('VII-A', 'IPA'), grades('VII-B', 'MTK'), { view: 'accounts' }]) {
    assert.deepEqual(f.api('getAll', req), denied('FORBIDDEN'));
  }
  assert.deepEqual(f.api('saveNilai', { items: [item('SIM-A', 'MTK', 87)] }), { ok: true, data: { updated: 1 } });
  assert.deepEqual(f.api('getAll', grades('VII-A', 'MTK')).data.grades, [item('SIM-A', 'MTK', 87)]);
});

test('Wali dapat membaca laporan rombel sendiri dan mengisi rombel lain sesuai mapel ampu', () => {
  const f = fixture();
  f.as('wali@test.invalid');
  assert.deepEqual(f.api('getAll', report('VII-A')).data.students.map(s => s.id), ['SIM-A']);
  assert.deepEqual(f.api('getAll', report('VII-B')), denied('FORBIDDEN'));
  assert.deepEqual(f.api('getAll', grades('VII-A', 'MTK')), denied('FORBIDDEN'));
  assert.equal(f.api('getAll', grades('VII-B', 'MTK')).ok, true);
  assert.deepEqual(f.api('saveNilai', { items: [item('SIM-B', 'MTK', 95)] }), { ok: true, data: { updated: 1 } });
  assert.deepEqual(f.api('saveNilai', { items: [item('SIM-A', 'MTK', 95)] }), denied('FORBIDDEN'));
});

test('Batch campuran atau input rusak tidak mengubah fixture', () => {
  const f = fixture();
  f.as('guru@test.invalid');
  const before = f.store.get('ERAPOR_TEST_GRADES');
  assert.deepEqual(f.api('saveNilai', { items: [item('SIM-A', 'MTK', 90), item('SIM-B', 'MTK', 92)] }), denied('FORBIDDEN'));
  assert.deepEqual(f.api('saveNilai', { items: [item('SIM-A', 'MTK', '90')] }), denied('INVALID_REQUEST'));
  assert.deepEqual(f.api('saveNilai', { items: [item('SIM-A', 'MTK', 90), item('SIM-A', 'MTK', 92)] }), denied('INVALID_REQUEST'));
  assert.equal(f.store.get('ERAPOR_TEST_GRADES'), before);
  assert.deepEqual(f.writes, []);
});

test('Identitas dan penugasan diperiksa kembali setelah sesi terlihat aktif dan setelah menunggu kunci', () => {
  const f = fixture();
  f.as('guru@test.invalid');
  assert.equal(f.api('session').ok, true);
  f.platform.LockService.getScriptLock = () => ({
    tryLock() {
      const accounts = JSON.parse(f.store.get('ERAPOR_TEST_ACCOUNTS'));
      accounts.find(a => a.role === 'guru').active = false;
      f.store.set('ERAPOR_TEST_ACCOUNTS', JSON.stringify(accounts));
      return true;
    },
    releaseLock() {}
  });
  assert.deepEqual(f.api('saveNilai', { items: [item('SIM-A', 'MTK', 90)] }), denied('FORBIDDEN'));
  assert.deepEqual(f.api('getAll', grades('VII-A', 'MTK')), denied('FORBIDDEN'));
  assert.deepEqual(f.writes, []);
});
