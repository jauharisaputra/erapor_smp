// Uji simpan Akun Guru ke Google Sheets (diporting dari e-Rapor SMK PR #26) tanpa browser: fungsi diambil dari
// index.html dan dijalankan di node:vm dengan server Apps Script tiruan. Jalankan: node tests/akun-guru-sheets.mjs index.html
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(process.argv[2] || 'index.html', 'utf8');
function ambil(nama) {
  const awal = html.search(new RegExp(`\\n    (async )?function ${nama}\\(`));
  if (awal < 0) throw new Error('tidak ada fungsi ' + nama);
  const akhir = html.indexOf('\n    }\n', awal);
  return html.slice(awal, akhir + 7);
}
function ambilConst(nama) {
  const awal = html.indexOf(`    const ${nama} = `);
  return html.slice(awal, html.indexOf(';\n', awal) + 2);
}

let ok = true;
const check = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) ok = false; };
const KUNCI_EDIT = 'erapor_smp_edited_users_v1', KUNCI_HAPUS = 'erapor_smp_deleted_users_v1';

function buatKonteks(serverUsers, gasImpl, { gas = 'https://gas.test/exec', lokal = {} } = {}) {
  const el = {};
  const elemen = id => el[id] || (el[id] = {
    id, value: '', textContent: '', className: '', innerHTML: '', disabled: false,
    classList: { _s: new Set(['hidden']), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, contains(c) { return this._s.has(c); } }
  });
  const alerts = [];
  const store = new Map(Object.entries(lokal));
  const ctx = {
    console, JSON, String, Number, Set, Map, Array, Object, Math, Promise, Error, setTimeout,
    alerts, el, server: serverUsers, kiriman: [],
    document: { getElementById: elemen },
    localStorage: { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
    lucide: { createIcons() {} },
    alert: m => alerts.push(String(m)),
    setSyncBadge() {},
    GAS_WEB_APP_URL: gas, currentTab: 'akun-guru', syncSedangJalan: false, sedangSimpanNilai: false,
    filterRoleAkun: 'ALL', searchAkunQuery: '', showPasswordsMap: {}, currentUser: { nama: 'Admin', role: 'admin' },
    callGasPost: async body => { ctx.kiriman.push(body); return gasImpl(body, serverUsers); },
    // Tiruan bagian akun dari syncFromGoogleSheets (bagian aslinya diperiksa di bawah).
    syncFromGoogleSheets: async () => { ctx.db.users = serverUsers.map(u => ({ ...u })); ctx.hapusOverrideAkunLokal(); return true; },
    store,
  };
  ctx.db = { users: serverUsers.map(u => ({ ...u })) };
  vm.createContext(ctx);
  const kode = [
    ambilConst('DELETED_USERS_STORAGE_KEY'), ambilConst('EDITED_USERS_STORAGE_KEY'),
    ...['getDeletedUsernamesLocal', 'addDeletedUsernameLocal', 'removeDeletedUsernameLocal', 'getEditedUsersLocal',
      'saveEditedUserLocal', 'applyLocalUserOverridesToDb', 'hapusOverrideAkunLokal', 'barisAkunSheets', 'muatUlangAkunDariSheets', 'escHtml',
      'openModalEditUser', 'closeModalEditUser', 'tampilkanStatusEditAkun', 'bedaAkunSheets', 'submitEditUser',
      'hapusAkunGuru', 'renderAkunGuru'].map(ambil),
    'globalThis.__f = { openModalEditUser, submitEditUser, hapusAkunGuru, renderAkunGuru, hapusOverrideAkunLokal, applyLocalUserOverridesToDb };',
    'globalThis.hapusOverrideAkunLokal = hapusOverrideAkunLokal;'
  ].join('\n');
  vm.runInContext(kode, ctx);
  return ctx;
}
const awal = () => [
  { username: 'jauhari.saputra', password: 'p1', nama: 'Jauhari Saputra, S.Kom.', role: 'admin', ampu: 'Administrator Aplikasi e-Rapor' },
  { username: 'noni', password: 'rahasia9', nama: 'Noni', role: 'walas', ampu: 'Wali Kelas VII A | Matematika (VII A)' },
];
async function edit(ctx, idx, nama) {
  ctx.__f.openModalEditUser(idx);
  ctx.el['edit-user-nama'].value = nama;
  await ctx.__f.submitEditUser({ preventDefault() {} });
}
const gasBaik = (b, s) => {
  if (b.action === 'updateUser') { const u = s.find(x => x.username === b.old_username); Object.assign(u, { username: b.username, password: b.password, nama: b.nama, role: b.role, ampu: b.ampu }); return { status: 'ok' }; }
  return { status: 'error', message: 'aksi tidak dikenal' };
};

// 1. Server menyimpan -> pesan berhasil, modal tertutup, data dari Sheets, salinan lama di browser dibuang
{
  const ctx = buatKonteks(awal(), gasBaik, { lokal: { [KUNCI_EDIT]: JSON.stringify({ noni: { username: 'noni', nama: 'Nama Lama', password: 'x', role: 'walas', ampu: '' } }) } });
  await edit(ctx, 1, 'Noni, S.Pd');
  check(ctx.server[1].nama === 'Noni, S.Pd' && ctx.kiriman[0].action === 'updateUser' && ctx.kiriman[0].old_username === 'noni', '1: updateUser menulis nama baru ke Sheets');
  check(/Tersimpan ke Google Sheets/.test(ctx.alerts.at(-1)) && ctx.alerts.at(-1).includes('Noni, S.Pd'), '1: pesan berhasil menyebut nama di database');
  check(ctx.el['modal-edit-user'].classList.contains('hidden'), '1: modal tertutup');
  check(!ctx.store.has(KUNCI_EDIT) && !ctx.store.has(KUNCI_HAPUS), '1: tidak ada salinan akun (termasuk password) di browser');
}
// 2. Server menolak updateUser dan addUser -> pesan BELUM, modal tetap terbuka, daftar tetap nama Sheets
{
  const ctx = buatKonteks(awal(), () => ({ status: 'error', message: 'Token tidak valid' }));
  await edit(ctx, 1, 'Noni, S.Pd');
  check(ctx.server[1].nama === 'Noni', '2: Sheets tidak berubah');
  check(/BELUM tersimpan/.test(ctx.alerts.at(-1)) && ctx.alerts.at(-1).includes('Nama di Sheets: "Noni"') && ctx.alerts.at(-1).includes('Token tidak valid'), '2: pesan gagal jelas dengan nama di Sheets dan pesan server');
  check(!ctx.el['modal-edit-user'].classList.contains('hidden') && /Belum tersimpan/.test(ctx.el['edit-user-status'].textContent), '2: modal tetap terbuka dengan status merah');
  check(ctx.db.users[1].nama === 'Noni' && !ctx.store.has(KUNCI_EDIT), '2: aplikasi memakai nama dari Sheets, bukan salinan lokal');
  check(!ctx.alerts.join('\n').includes('rahasia9') && !ctx.el['edit-user-status'].textContent.includes('rahasia9'), '2: pesan dan status tidak memuat password');
  check(!ctx.el['edit-user-submit'].disabled, '2: tombol Simpan aktif lagi');
}
// 3. Server menjawab ok tapi tidak menyimpan -> tetap dilaporkan BELUM
{
  const ctx = buatKonteks(awal(), () => ({ status: 'ok' }));
  await edit(ctx, 1, 'Noni, S.Pd');
  check(/BELUM tersimpan/.test(ctx.alerts.at(-1)), '3: jawaban ok tanpa perubahan di Sheets tetap dilaporkan belum tersimpan');
}
// 4. Code.gs lama: updateUser tidak dikenal, addUser menambah baris ganda -> diberi tahu
{
  const ctx = buatKonteks(awal(), (b, s) => {
    if (b.action === 'addUser') { s.push({ username: b.username, password: b.password, nama: b.nama, role: b.role, ampu: b.ampu }); return { status: 'ok' }; }
    return { status: 'error', message: 'aksi tidak dikenal' };
  });
  await edit(ctx, 1, 'Noni, S.Pd');
  check(/BELUM tersimpan/.test(ctx.alerts.at(-1)) && ctx.alerts.at(-1).includes('Ada 2 baris dengan username "noni"'), '4: baris ganda dari addUser dilaporkan');
}
// 5. Code.gs lama: addUser memperbarui baris yang ada -> berhasil; username diganti -> addUser tidak dicoba
{
  const ctx = buatKonteks(awal(), (b, s) => {
    if (b.action === 'addUser') { Object.assign(s.find(x => x.username === b.username), { nama: b.nama }); return { status: 'ok' }; }
    return { status: 'error', message: 'aksi tidak dikenal' };
  });
  await edit(ctx, 1, 'Noni, S.Pd');
  check(/Tersimpan ke Google Sheets/.test(ctx.alerts.at(-1)), '5: cadangan addUser yang memperbarui baris dianggap berhasil setelah dicek');
  const ctx2 = buatKonteks(awal(), () => ({ status: 'error', message: 'aksi tidak dikenal' }));
  ctx2.__f.openModalEditUser(1);
  ctx2.el['edit-user-username'].value = 'noni.baru';
  await ctx2.__f.submitEditUser({ preventDefault() {} });
  check(!ctx2.kiriman.some(k => k.action === 'addUser') && /tidak ditemukan di Sheets/.test(ctx2.alerts.at(-1)), '5: username diganti tanpa updateUser tidak membuat akun baru lewat addUser');
}
// 6. Daftar Akun Guru menampilkan nama dari Sheets
{
  const ctx = buatKonteks(awal(), gasBaik);
  const wadah = { innerHTML: '' };
  ctx.__f.renderAkunGuru(wadah);
  check(wadah.innerHTML.includes('>Noni</td>') && !wadah.innerHTML.includes('rahasia9'), '6: daftar menunjukkan nama Sheets, password tetap tersembunyi');
}
// 7. Hapus: gagal di server -> akun tetap tampil dan ada pesan; berhasil -> hilang tanpa pesan
{
  const ctx = buatKonteks(awal(), () => ({ status: 'error', message: 'gagal' }));
  ctx.confirm = () => true;
  await ctx.__f.hapusAkunGuru(1);
  check(ctx.db.users.some(u => u.username === 'noni') && /BELUM terhapus/.test(ctx.alerts.at(-1)) && !ctx.store.has(KUNCI_HAPUS), '7: hapus gagal tidak disembunyikan di browser');
  const ctx2 = buatKonteks(awal(), (b, s) => { if (b.action === 'deleteUser') { s.splice(s.findIndex(x => x.username === b.username), 1); return { status: 'ok' }; } });
  ctx2.confirm = () => true;
  await ctx2.__f.hapusAkunGuru(1);
  check(!ctx2.db.users.some(u => u.username === 'noni') && ctx2.alerts.length === 0, '7: hapus berhasil tanpa pesan galat');
}
// 8. Mode lokal (tanpa URL Apps Script): simpan dan hapus tetap di browser seperti sebelumnya
{
  const ctx = buatKonteks(awal(), () => { throw new Error('tidak boleh memanggil server'); }, { gas: '' });
  await edit(ctx, 1, 'Noni Lokal');
  check(ctx.kiriman.length === 0 && ctx.db.users[1].nama === 'Noni Lokal' && /browser ini saja/.test(ctx.alerts.at(-1)), '8: mode lokal menyimpan di browser dengan pesan jelas');
  ctx.db.users = awal();
  ctx.__f.applyLocalUserOverridesToDb();
  check(ctx.db.users[1].nama === 'Noni Lokal', '8: salinan lokal tetap dipakai saat aplikasi dibuka tanpa Sheets');
}
// 9. syncFromGoogleSheets asli: akun dari Sheets saja, salinan lokal dibuang
{
  const sync = ambil('syncFromGoogleSheets');
  check(!sync.includes('getEditedUsersLocal') && !sync.includes('getDeletedUsernamesLocal') && sync.includes('hapusOverrideAkunLokal()'), '9: muat dari Sheets tidak lagi ditimpa salinan akun di browser');
  check(html.includes('id="edit-user-status"') && html.includes('id="edit-user-submit"'), '9: modal punya kotak status dan tombol simpan ber-id');
}
process.exit(ok ? 0 : 1);
