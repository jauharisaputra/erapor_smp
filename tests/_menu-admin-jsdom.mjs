// Pembantu uji jsdom untuk menu pemantauan & admin e-Rapor SMP (progres, pengingat, pengampu, kelola mapel).
// Server Apps Script tiruan: login, getAll, saveTpScope (mengganti isi satu lingkup guru+kelas+mapel), lainnya ok.
import fs from 'node:fs';
import { JSDOM, VirtualConsole } from 'jsdom';

export const sleep = ms => new Promise(r => setTimeout(r, ms));

export function bacaHtml(argv) {
  return fs.readFileSync(argv[2] || new URL('../index.html', import.meta.url), 'utf8');
}

export function buatServer({ users, siswa, nilai = [], tpList = [], walas = [] }) {
  const server = { users, siswa, nilai, tpList, walas, kiriman: [], gagal: null };
  server.gas = body => {
    switch (body.action) {
      case 'login': {
        const u = server.users.find(x => x.username === body.username);
        return u ? { status: 'ok', user: { username: u.username, nama: u.nama, role: u.role, ampu: u.ampu } } : { status: 'error', message: 'x' };
      }
      case 'getAll': return { status: 'ok', data: { users: server.users, siswa: server.siswa, tpList: server.tpList, nilai: server.nilai, walas: server.walas } };
      case 'saveTpScope': {
        server.kiriman.push(body);
        if (server.gagal) return { status: 'error', message: server.gagal };
        const sama = t => String(t.teacher_key) === body.teacher_key && String(t.kelas || '') === body.kelas && t.mapel === body.mapel;
        server.tpList = server.tpList.filter(t => !sama(t))
          .concat(body.items.map((teks, i) => ({ id_tp: 'TP' + (i + 1), teacher_key: body.teacher_key, kelas: body.kelas, mapel: body.mapel, deskripsi_tp: teks })));
        return { status: 'ok' };
      }
      default:
        server.kiriman.push(body);
        return { status: 'ok' };
    }
  };
  return server;
}

export async function perangkat(html, server, nama, { local = {} } = {}) {
  const vc = new VirtualConsole();
  const galat = [];
  vc.on('jsdomError', e => {
    if (/Could not load|Not implemented: (navigation|HTMLCanvas|window\.scrollTo|window\.print)/.test(e.message)) return;
    galat.push(e.message);
    console.log(`  [${nama}] jsdomError`, e.message.slice(0, 300));
  });
  const dom = new JSDOM(html.replace(/<script src="[^"]*"[^>]*><\/script>/g, ''), {
    url: 'https://app.test/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(win) {
      for (const [k, v] of Object.entries(local)) win.localStorage.setItem(k, v);
      try { Object.defineProperty(win, 'crypto', { value: globalThis.crypto, configurable: true }); } catch (_) {}
      win.TextEncoder = TextEncoder;
      win.Uint8Array = Uint8Array;
      win.lucide = { createIcons() {} };
      win.structuredClone = structuredClone;
      win.__alert = [];
      win.alert = m => { win.__alert.push(String(m)); };
      win.confirm = () => true;
      win.scrollTo = () => {};
      win.__print = 0;
      win.print = () => { win.__print++; };
      win.__salin = [];
      Object.defineProperty(win.navigator, 'clipboard', { value: { writeText: async t => { win.__salin.push(t); } } });
      win.fetch = async (url, opts = {}) => {
        const body = opts.method === 'POST' ? JSON.parse(opts.body) : { action: new URL(url).searchParams.get('action') };
        return { json: async () => structuredClone(server.gas(body)), ok: true };
      };
    }
  });
  await sleep(50);
  const win = dom.window;
  return { win, doc: win.document, galat, ev: code => win.eval(code), close: () => win.close() };
}

export async function masuk(d, username) {
  const doc = d.doc;
  doc.getElementById('login-user').value = username;
  doc.getElementById('login-pass').value = 'x';
  doc.getElementById('login-form').dispatchEvent(new d.win.Event('submit', { bubbles: true, cancelable: true }));
  for (let i = 0; i < 200 && doc.getElementById('app-screen').classList.contains('hidden'); i++) await sleep(50);
  if (doc.getElementById('app-screen').classList.contains('hidden')) throw new Error('login gagal ' + username);
  for (let i = 0; i < 100 && d.ev('syncSedangJalan'); i++) await sleep(50);
  await sleep(50);
}

export function pemeriksa() {
  const st = { ok: true };
  st.check = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) st.ok = false; };
  return st;
}

export const u = (username, nama, role, ampu) => ({ username, password: 'x', nama, role, ampu });
export const nilaiBaris = (nis, mapel, nilai_akhir, extra = {}) =>
  ({ nis, mapel, nilai_akhir, tp_tercapai: '', tp_bimbingan: '', deskripsi: '', komponen_json: '', ...extra });
export const siswaBaris = (nis, nama, kelas) => ({ nis, nisn: '00' + nis, nama, kelas });
