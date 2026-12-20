// Pembantu uji jsdom untuk e-Rapor SMP: membuka index.html dengan Apps Script tiruan (tanpa jaringan),
// lalu login sebagai akun tertentu. Dipakai oleh uji fitur yang diporting dari e-Rapor SMK.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { JSDOM, VirtualConsole } from 'jsdom';
const require = createRequire(import.meta.url);
// Pustaka Excel yang sama dengan CDN aplikasi, dimuat ke dalam jendela jsdom.
export const XLSX = require('xlsx');
const XLSX_JS = fs.readFileSync(require.resolve('xlsx/dist/xlsx.full.min.js'), 'utf8');

export const sleep = ms => new Promise(r => setTimeout(r, ms));

// gas(body) -> objek balasan JSON (body.action: login, getAll, saveNilai, saveWalas, saveTpScope, ...)
export async function bukaAplikasi(file, { gas, username, password = 'x', confirm, alert, beforeParse } = {}) {
  const html = fs.readFileSync(file, 'utf8');
  const vc = new VirtualConsole();
  const galat = [];
  vc.on('jsdomError', e => { if (!/Could not load|Not implemented: (navigation|HTMLCanvas|window\.scrollTo)/.test(e.message)) galat.push(e.message); });
  const pesan = [];
  const dom = new JSDOM(html.replace(/<script src="[^"]*"[^>]*><\/script>/g, ''), {
    url: 'https://app.test/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(win) {
      win.lucide = { createIcons() {} };
      win.structuredClone = structuredClone;
      win.alert = m => { pesan.push(String(m)); if (alert) alert(m); };
      win.confirm = m => { pesan.push(String(m)); return confirm ? confirm(m) : true; };
      win.scrollTo = () => {}; win.print = () => {};
      // jsdom tidak punya crypto.subtle (dipakai idAkunPenilaian); pakai Web Crypto milik Node.
      if (!win.crypto?.subtle) Object.defineProperty(win, 'crypto', { value: globalThis.crypto, configurable: true });
      win.TextEncoder = globalThis.TextEncoder;
      // jsdom versi ini belum punya Blob.arrayBuffer (ada di semua browser modern).
      if (!win.Blob.prototype.arrayBuffer) win.Blob.prototype.arrayBuffer = function () {
        return new Promise((ok, gagal) => { const r = new win.FileReader(); r.onload = () => ok(r.result); r.onerror = () => gagal(r.error); r.readAsArrayBuffer(this); });
      };
      if (win.HTMLDialogElement && !win.HTMLDialogElement.prototype.showModal) {
        win.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
        win.HTMLDialogElement.prototype.close = function () { if (!this.open) return; this.open = false; this.dispatchEvent(new win.Event('close')); };
      }
      win.fetch = async (url, opts = {}) => {
        const body = opts.method === 'POST' ? JSON.parse(opts.body) : { action: new URL(url).searchParams.get('action') };
        const res = gas(body);
        return { ok: true, json: async () => structuredClone(res) };
      };
      win.eval(XLSX_JS);
      if (beforeParse) beforeParse(win);
    }
  });
  const win = dom.window, doc = win.document;
  await sleep(50);
  for (let i = 0; i < 100 && win.eval('syncSedangJalan'); i++) await sleep(20);
  if (username) {
    doc.getElementById('login-user').value = username;
    doc.getElementById('login-pass').value = password;
    doc.getElementById('login-form').dispatchEvent(new win.Event('submit', { cancelable: true }));
    for (let i = 0; i < 200 && doc.getElementById('app-screen').classList.contains('hidden'); i++) await sleep(25);
    for (let i = 0; i < 100 && win.eval('syncSedangJalan'); i++) await sleep(20);
    await sleep(50);
  }
  return { dom, win, doc, ev: code => win.eval(code), pesan, galat };
}

// Berkas Excel/CSV untuk <input type=file>: kembalikan objek File milik jendela jsdom.
export function berkasExcel(win, aoa, nama = 'data.xlsx') {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), 'Sheet1');
  const isi = nama.endsWith('.csv') ? XLSX.write(wb, { type: 'string', bookType: 'csv' }) : XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  return new win.File([nama.endsWith('.csv') ? isi : new Uint8Array(isi)], nama);
}

export function pemeriksa() {
  let ok = true, jumlah = 0;
  const check = (c, msg) => { jumlah++; console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) ok = false; };
  return { check, selesai: () => { console.log(`${ok ? 'LULUS' : 'GAGAL'} (${jumlah} cek)`); process.exit(ok ? 0 : 1); } };
}
