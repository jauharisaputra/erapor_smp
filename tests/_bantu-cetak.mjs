// Bantuan uji jsdom untuk fitur cetak rapor (dipakai tests/*.mjs fitur cetak). Bukan uji tersendiri.
// Membuat "perangkat" (satu browser) dengan Apps Script tiruan: getAll, login, saveTpScope (dipakai baris khusus),
// saveNilai, saveWalas. Butuh paket jsdom@26.
import { readFileSync } from 'node:fs';
import { JSDOM, VirtualConsole } from 'jsdom';

export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const PNG_A = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
export const PNG_B = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

export function bacaHtml(path) {
  let html = readFileSync(path, 'utf8');
  const startup = "if (GAS_WEB_APP_URL) { syncFromGoogleSheets(); } else { setSyncBadge('local', 'Mode Lokal'); }";
  if (html.split(startup).length !== 2) throw new Error('baris startup tidak ditemukan');
  // Tanpa sinkron otomatis saat dibuka; uji memanggil login() sendiri. Skrip CDN dibuang.
  html = html.replace(startup, 'window.__siap = true;').replace(/<script src="[^"]*"[^>]*><\/script>/g, '');
  return html;
}

// Server tiruan bersama (satu "Google Sheets" untuk beberapa perangkat).
export function buatServer({ users, siswa, nilai = [], walas = [], tp = [] }) {
  const sv = { users, siswa, nilai, walas, tp, log: [], mati: false };
  sv.gas = body => {
    sv.log.push(body.action);
    switch (body.action) {
      case 'getAll': return { status: 'ok', data: { users: sv.users, siswa: sv.siswa, tpList: sv.tp, nilai: sv.nilai, walas: sv.walas } };
      case 'login': {
        const u = sv.users.find(x => x.username === body.username && x.password === body.password);
        return u ? { status: 'ok', user: u } : { status: 'error', message: 'salah' };
      }
      case 'saveTpScope': {
        if (sv.mati) return { status: 'error', message: 'server sibuk' };
        if ((body.items || []).some(t => String(t).length > 50000)) return { status: 'error', message: 'sel terlalu panjang' };
        const sama = t => String(t.teacher_key) === String(body.teacher_key) && String(t.kelas || '') === String(body.kelas || '') && t.mapel === body.mapel;
        sv.tp = sv.tp.filter(t => !sama(t)).concat((body.items || []).map((teks, i) => ({ id_tp: 'TP' + (i + 1), mapel: body.mapel, deskripsi_tp: teks, teacher_key: body.teacher_key, kelas: body.kelas || '' })));
        return { status: 'ok' };
      }
      case 'saveNilai': case 'saveWalas': return { status: 'ok' };
      default: return { status: 'error', message: 'aksi tidak ada: ' + body.action };
    }
  };
  return sv;
}

export async function perangkat(html, server, { nama = 'P', local = {}, galat = [] } = {}) {
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => { if (!/Could not load|Not implemented|Could not parse CSS stylesheet/.test(e.message)) galat.push(`[${nama}] ${e.message.slice(0, 300)}`); });
  const pesan = [];
  const dom = new JSDOM(html, {
    url: 'https://app.test/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(win) {
      win.lucide = { createIcons() {} };
      win.alert = m => pesan.push(String(m));
      win.confirm = () => true;
      win.scrollTo = () => {};
      win.print = () => { win.__dicetak = (win.__dicetak || 0) + 1; };
      win.structuredClone = structuredClone;
      if (!win.CSS) win.CSS = {};
      if (!win.CSS.escape) win.CSS.escape = s => String(s).replace(/[^a-zA-Z0-9_-]/g, c => '\\' + c);
      win.fetch = async (url, opts = {}) => {
        const body = opts.method === 'POST' ? JSON.parse(opts.body) : { action: new URL(url).searchParams.get('action') };
        const out = server ? server.gas(body) : { status: 'error' };
        return { ok: true, json: async () => structuredClone(out) };
      };
      for (const [k, v] of Object.entries(local)) win.localStorage.setItem(k, v);
    }
  });
  const win = dom.window;
  for (let i = 0; i < 40 && !win.__siap; i++) await sleep(25);
  const ev = code => win.eval(code);
  if (!server) ev("GAS_WEB_APP_URL = '';");
  return { win, ev, pesan, doc: win.document, close: () => win.close() };
}

// Login tanpa formulir: pasang currentUser seperti alur login lalu muat dari Sheets tiruan.
export async function login(p, username, semester = '2026/2027 Ganjil') {
  const u = p.ev(`JSON.stringify(db.users.find(x => String(x.username).toLowerCase() === ${JSON.stringify(username.toLowerCase())}) || null)`);
  let akun = JSON.parse(u);
  if (!akun) {
    // Akun dari server (db.users lokal belum memuat): sinkron dulu.
    await p.ev('syncFromGoogleSheets()');
    akun = JSON.parse(p.ev(`JSON.stringify(db.users.find(x => String(x.username).toLowerCase() === ${JSON.stringify(username.toLowerCase())}) || null)`));
  }
  if (!akun) throw new Error('akun tidak ada: ' + username);
  p.ev(`currentUser = { nama: ${JSON.stringify(akun.nama)}, role: ${JSON.stringify(akun.role)}, ampu: ${JSON.stringify(akun.ampu || '')}, roleLabel: '', semester: ${JSON.stringify(semester)}, loginUsername: ${JSON.stringify(username)} };
    document.getElementById('login-screen').classList.add('hidden');
    document.getElementById('app-screen').classList.remove('hidden');`);
  if (p.ev('!!GAS_WEB_APP_URL')) await p.ev('syncFromGoogleSheets()');
  p.ev('renderSidebar()');
}

export function pencatat() {
  let lulus = 0, gagal = 0;
  const cek = (kondisi, nama) => { if (kondisi) { lulus++; console.log('ok -', nama); } else { gagal++; console.log('GAGAL -', nama); } };
  const selesai = (judul, galat = []) => {
    galat.forEach(g => { gagal++; console.log('GAGAL - galat jsdom', g); });
    console.log(`${judul}: ${lulus} lulus, ${gagal} gagal`);
    if (gagal) process.exit(1);
  };
  return { cek, selesai };
}
